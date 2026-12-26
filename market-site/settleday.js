// settleday.js — 관심종목 탭 "올해 세금에 들어가는 마지막 매도일" 카드 (2026-12-24 개발 작업).
// 해외주식 양도소득세는 주문한 날이 아니라 결제되는 날의 해로 정해진다. 미국 거래일에 판 것이 한국에서 언제 결제되는지 날짜로 셈하고, 그해 몫으로 들어가는 마지막 거래일과 앞으로 남은 거래일을 보인다.
// 셈: 미국 결제일 = 판 거래일의 다음 미국 거래일(T+1, 2024-05-28 부터) → 한국 결제일 = 그다음 날부터 처음 오는 한국 영업일. 2026년은 12/29 매도 → 12/31 결제, 12/30 매도 → 2027/1/4 결제로 보도와 같다(파이낸셜뉴스 12/20, 메가경제 12/13).
// 한국 공휴일은 12월 1일 ~ 1월 10일에 드는 것(성탄절 · 그 대체공휴일 · 1월 1일)만 안다. 그래서 셈하는 범위도 그 사이뿐이다. 미국 휴장일은 status.js(2028년까지).
// 날짜 셈만 한다 — 팔라거나 공제를 채우라는 말은 만들지 않는다(고정 규칙 1-6). 세무 자문이 아니다. 커넥터·db 를 부르지 않는다. 글자는 textContent 로만.
// selllog.js 다음, holdmix.js 앞에 불러온다. status.js 는 뒤에 불러오므로 그릴 때 읽는다. window.stlLine() 은 세금 · 일부 팔기 · 판 기록 카드가 같은 날짜를 적는 길, window.stlDay(판 날) · stlMax() 는 판 기록의 "결제일로 바꾸기"가 쓰는 길. stl… 계산은 node 로 테스트할 수 있다.
// C = { trading(날짜) → 미국 거래일인지, shift(날짜, n), dow(날짜) → 0 일요일 } (status.js 의 isTradingDay · shiftDay · dowOf)
function stlKrOpen(d, C) {
  const w = C.dow(d), md = d.slice(5), y = d.slice(0, 5); if (w === 0 || w === 6 || md === "12-25" || md === "01-01") return false;
  const x = C.dow(y + "12-25"); return !(w === 1 && ((x === 6 && md === "12-27") || (x === 0 && md === "12-26")));   // 성탄절이 토·일이면 다음 월요일이 대체공휴일
}
const stlIn = d => /^20\d{2}-(12-\d{2}|01-(0[1-9]|10))$/.test(d);   // 한국 공휴일을 아는 범위
// 판 거래일 → { us 미국 결제일, kr 한국 결제일, year 세금이 들어가는 해 }. 거래일이 아니거나 범위 밖이면 null
function stlOf(d, C) {
  if (!stlIn(d) || !C.trading(d)) return null;
  let us = C.shift(d, 1); while (!C.trading(us)) us = C.shift(us, 1);
  let kr = C.shift(us, 1); while (!stlKrOpen(kr, C)) kr = C.shift(kr, 1);
  return { us, kr, year: +kr.slice(0, 4) };
}
// 그해 세금에 들어가는 마지막 미국 거래일
function stlLast(year, C) { for (let d = year + "-12-31"; d >= year + "-12-01"; d = C.shift(d, -1)) { const s = stlOf(d, C); if (s && s.year === year) return d; } return null; }
// today = 미국 동부 날짜, done = 오늘 장이 애프터마켓까지 끝났는지 → { last, left 남은 거래일(오늘이 안 끝났으면 넣음), rows 보일 거래일 }
function stlPlan(today, done, C) {
  const year = +today.slice(0, 4), last = stlLast(year, C); if (!last) return null;
  const from = done ? C.shift(today, 1) : today; let left = 0; for (let d = from; d <= last; d = C.shift(d, 1)) if (C.trading(d)) left++;
  const rows = []; let a = last, n = 0; while (n < 3 && a > from) { a = C.shift(a, -1); if (C.trading(a)) n++; } if (from > a) a = from;
  for (let d = a; rows.length < 6 && stlIn(d); d = C.shift(d, 1)) { const s = stlOf(d, C); if (s) { rows.push(Object.assign({ d }, s)); if (d > last && rows.filter(x => x.d > last).length === 2) break; } }
  return { year, last, left, rows };
}
// 지금까지 판 것이 결제될 수 있는 가장 늦은 날. 판 기록에 아직 오지 않은 결제일을 적을 수 있게 하는 한도. today = 미국 동부 날짜. 셈할 수 없는 때(범위 밖)는 null
function stlMaxOf(today, C) { let d = today; for (let i = 0; i < 10 && !C.trading(d); i++) d = C.shift(d, -1); const s = stlOf(d, C); return s ? s.kr : null; }
if (typeof module !== "undefined") module.exports = { stlKrOpen, stlIn, stlOf, stlLast, stlPlan, stlMaxOf };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof onShow === "undefined") return;
  const OPEN = "watch-settle-open", B = "#hstl"; let open = window.innerWidth >= 820, pick = "", painted = "";
  try { const v = localStorage.getItem(OPEN); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const cal = () => (typeof isTradingDay === "function" && typeof shiftDay === "function" && typeof dowOf === "function" && typeof zoneParts === "function" ? { trading: isTradingDay, shift: shiftDay, dow: dowOf } : null);
  const DW = "일월화수목금토", md = (d, C) => +d.slice(5, 7) + "/" + +d.slice(8) + "(" + DW[C.dow(d)] + ")", ymd = (d, C) => d.slice(0, 4) + "년 " + md(d, C);
  const early = d => typeof US_EARLY_CLOSE !== "undefined" && US_EARLY_CLOSE.has(d);
  function plan() {
    const C = cal(); if (!C) return null; const p = zoneParts(new Date(), "America/New_York"); if (+p.ymd.slice(0, 4) > +CALENDAR_UNTIL.slice(0, 4)) return null;
    const P = stlPlan(p.ymd, p.min >= (early(p.ymd) ? 17 : 20) * 60, C); return P ? Object.assign(P, { C, today: p.ymd }) : null;
  }
  // 세금 · 일부 팔기 · 판 기록 카드의 "어느 해 세금인지" 문장 뒤에 붙는 말
  window.stlLine = () => { try { const P = plan(); return P ? " 날짜로 셈하면 " + P.year + "년 세금에 들어가는 것은 미국 날짜 " + md(P.last, P.C) + "에 판 것까지입니다(마감 시각은 증권사에 확인)." : ""; } catch (e) { return ""; } };
  // 판 기록(selllog.js)의 "결제일로 바꾸기"가 쓰는 길. 판 날(미국 날짜) → {kr, year, from, to 읽는 말} / 미국 · 한국 모두 쉬는 날이면 {off: true} / 셈할 수 없으면 null
  window.stlDay = d => { try {
    const C = cal(); if (!C || !stlIn(d) || d.slice(0, 4) > CALENDAR_UNTIL.slice(0, 4)) return null; const s = stlOf(d, C);
    return s ? { kr: s.kr, year: s.year, from: md(d, C), to: ymd(s.kr, C) } : stlKrOpen(d, C) ? null : { off: true, from: md(d, C) };
  } catch (e) { return null; } };
  window.stlMax = () => { try { const C = cal(), t = zoneParts(new Date(), "America/New_York").ymd; return C && t <= CALENDAR_UNTIL ? stlMaxOf(t, C) : null; } catch (e) { return null; } };
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .sth{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .sth i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .stw{color:var(--ma5)}" + B + " .stf{font-size:11.5px;color:var(--muted)}" + B + " .stin," + B + " .stout{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:4px 0 0;font-size:13px;font-weight:600}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " li b{font-weight:600;color:var(--ink)}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .str{text-align:right}" + B + " li.stl b{color:var(--ma5)}"
    + B + " label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft)}" + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0;color-scheme:dark}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; }, put = (p, t) => p.appendChild(document.createTextNode(t));
  const box = document.createElement("section"); box.id = "hstl"; box.setAttribute("aria-label", "올해 세금에 들어가는 마지막 매도일"); box.hidden = true; form.before(box);
  const head = el(box, "button", "sth", "올해 세금에 들어가는 마지막 매도일"), arrow = el(head, "i"), top = el(box, "div", "stout"), inn = el(box, "div", "stin"), list = el(inn, "div", "stout"), lab = el(inn, "label", "", "판 날을 골라 결제일 보기 (미국 날짜, 12월 1일 ~ 1월 10일)"), inp = el(lab, "input"), res = el(inn, "div", "stout"), foot = el(inn, "div", "stout");
  head.type = "button"; inp.type = "date"; inp.id = "stlDate"; res.setAttribute("aria-live", "polite");
  function paint() {
    const P = plan(), hold = (() => { try { const H = window.hsmGet && window.hsmGet(); return !!(H && H.rows.length); } catch (e) { return false; } })();
    if (!P || !(hold || P.today.slice(5) >= "12-01" || P.today.slice(5) <= "01-10")) { box.hidden = true; painted = ""; return; }   // 철이 아니고 적은 보유도 없으면 자리를 차지하지 않는다
    box.hidden = false; const C = P.C, key = JSON.stringify([open, pick, P.today, P.left, P.last]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; [top, list, res, foot].forEach(x => { x.textContent = ""; });
    const p = el(top, "p");
    if (P.left > 0) { put(p, "미국 날짜 "); el(p, "b", "num", md(P.last, C)); put(p, "에 판 것까지 " + P.year + "년 세금에 들어갑니다. "); if (P.left <= 30) { put(p, "남은 거래일 "); el(p, "b", "num", P.left + "일"); put(p, P.left === 1 ? "(이날이 마지막)." : "."); } }
    else { put(p, P.year + "년 몫은 미국 날짜 "); el(p, "b", "num", md(P.last, C)); put(p, "에 판 것으로 끝났습니다. 지금부터 파는 것은 " + (P.year + 1) + "년 세금에 들어갑니다."); }
    if (!open) return;
    el(list, "h3", "", "이날 팔면 한국에서 결제되는 날"); const u = el(list, "ul"); u.setAttribute("aria-label", "판 날별 결제일");
    P.rows.forEach(r => {
      const li = el(u, "li", r.d === P.last ? "stl" : ""), e = early(r.d), n = C.shift(r.d, 1);
      el(li, "b", "num", "미국 " + md(r.d, C)); el(li, "span", "num str", ymd(r.kr, C) + " 결제");
      el(li, "small", "num", "한국시간 정규장 " + md(r.d, C) + " 23:30 ~ " + md(n, C) + (e ? " 03:00 (조기 폐장)" : " 06:00")); el(li, "small", "str", r.year + "년 세금" + (r.d === P.last ? " · 마지막" : ""));
    });
    inp.min = P.year + "-12-01"; inp.max = Math.min(P.year + 1, +CALENDAR_UNTIL.slice(0, 4)) + (P.year + 1 > +CALENDAR_UNTIL.slice(0, 4) ? "-12-31" : "-01-10"); if (document.activeElement !== inp && inp.value !== pick) inp.value = pick;
    if (pick) {
      const s = pick.slice(0, 4) <= CALENDAR_UNTIL.slice(0, 4) ? stlOf(pick, C) : null, q = el(res, "p", s ? "" : "stw");
      if (s) { put(q, "미국 " + ymd(pick, C) + "에 팔면 미국 결제 " + md(s.us, C) + " → 한국 결제 "); el(q, "b", "num", ymd(s.kr, C)); put(q, ", " + s.year + "년 세금입니다. \"판 기록\"에는 이 한국 결제일을 적으면 됩니다."); }
      else put(q, pick.slice(0, 4) > CALENDAR_UNTIL.slice(0, 4) || !stlIn(pick) ? "12월 1일 ~ 1월 10일 사이만 셈할 수 있습니다(" + CALENDAR_UNTIL.slice(0, 4) + "년까지)." : ymd(pick, C) + "은 미국 장이 쉬는 날입니다.");
    }
    const f = el(foot, "p"); put(f, "애프터마켓은 한국시간 다음 날 오전 10시(조기 폐장이면 7시)에 끝나지만, 증권사는 그보다 일찍 끊기도 합니다" + (P.year === 2026 ? "(2026년 보도: 12/30 오전 9시 30분 또는 9시 50분)" : "") + ". 그 시각을 넘긴 주문은 다음 거래일 몫이 될 수 있으니 쓰는 증권사 공지를 확인해 주세요.");
    el(foot, "p", "stf", "세금이 어느 해 것인지는 결제되는 날로 정해집니다. 셈한 방법: 판 날의 다음 미국 거래일에 미국에서 결제되고(T+1), 그다음 한국 영업일에 한국에서 결제된다고 봄. 미국 휴장일은 뉴욕증권거래소 일정, 한국은 성탄절 · 대체공휴일 · 1월 1일만 넣음(임시공휴일이 생기면 달라짐)."
      + (P.year === 2026 ? " 2026년 날짜는 파이낸셜뉴스(12/20) · 메가경제 보도와 맞춰 봄." : "") + " 날짜 셈일 뿐 세무 자문이 아니며, 매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  inp.addEventListener("input", () => { pick = /^\d{4}-\d{2}-\d{2}$/.test(inp.value) ? inp.value : ""; safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const r = w0.apply(this, arguments); safe(); return r; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") safe(); }, 30000);
  document.addEventListener("books-ready", safe);
})();
