// 장 시간표: 맨 위 한 줄에 지금 미국 장 상태와 다음 정규장이 열리거나 끝나는 때(한국시간)를 보여 주고, 누르면 앞으로 7거래일 시간표와 쉬는 날이 펼쳐진다.
// 2026-12-25 개발 작업. 장 시간·휴장일은 status.js 의 목록(뉴욕증권거래소 발표, 2028년까지)만 쓴다 — 여기에 날짜 목록을 따로 만들지 말 것.
// 한국시간은 동부 벽시계 시각을 시간대 자료(Intl)로 바꾼 것이라 서머타임이 저절로 반영된다. 커넥터 호출 0, 저장하는 값 0.
// 2026-12-25 개발 작업: 날마다 그날의 큰 일정(중요도 3 이상 경제 지표·연준)과 내 관심종목 실적·배당락을 붙인다. 일정은 data/events.json·data/dividends.json 을 펼칠 때 한 번 읽는다. 중요도는 calendar.js 의 calStars 그대로.
// status.js 다음, quickfind.js 앞에 불러온다. mkc… 계산 함수는 node 로 테스트할 수 있다.
const MKC_NY = "America/New_York", MKC_KR = "Asia/Seoul", MKC_ROWS = 7, MKC_OFFS = 4, MKC_LATER = 3;
const mkcS = typeof require === "function" && typeof module !== "undefined" ? require("./status.js") : { zoneParts, sessionOf, isTradingDay, shiftDay, closeMinute };

// 동부 날짜·분 → 실제 순간(ms). 여름(−4시간)·겨울(−5시간) 가운데 되짚어 맞는 쪽을 쓴다
function mkcMs(ymd, min) {
  const base = Date.parse(ymd + "T00:00:00Z") + min * 60000;
  for (const h of [4, 5]) { const ms = base + h * 3600000, p = mkcS.zoneParts(new Date(ms), MKC_NY); if (p.ymd === ymd && p.min === min) return ms; }
  return base + 5 * 3600000;
}
// 거래일 하루의 때 4개(ms). 조기 폐장이면 정규장은 13:00, 애프터마켓은 17:00(동부)에 끝난다(status.js sessionOf 와 같은 기준)
function mkcDay(ymd) {
  const c = mkcS.closeMinute(ymd), early = c !== 960;
  return { d: ymd, early, pre: mkcMs(ymd, 240), open: mkcMs(ymd, 570), close: mkcMs(ymd, c), end: mkcMs(ymd, early ? 1020 : 1200) };
}
// ymd 부터(그날 포함) n 거래일
function mkcDays(ymd, n) { const out = []; for (let d = ymd, i = 0; out.length < n && i < 60; d = mkcS.shiftDay(d, 1), i++) if (mkcS.isTradingDay(d)) out.push(d); return out; }
// 평일인데 쉬는 날 · 일찍 끝나는 날의 이름(달로 정해진다). 모르면 "공휴일"
function mkcName(ymd) {
  const m = ymd.slice(5, 7), d = +ymd.slice(8);
  if (mkcS.isTradingDay(ymd)) return { "07": "독립기념일 앞", "11": "추수감사절 다음 날", "12": "성탄 전날" }[m] || "";
  return m === "01" ? (d < 4 ? "새해 첫날" : "마틴 루터 킹 데이") : { "02": "대통령의 날", "03": "성금요일", "04": "성금요일", "05": "메모리얼 데이", "06": "준틴스", "07": "독립기념일", "09": "노동절", "11": "추수감사절", "12": "성탄절" }[m] || "공휴일";
}
const mkcWeekend = ymd => { const w = new Date(ymd + "T00:00:00Z").getUTCDay(); return w === 0 || w === 6; };
// 지금(ms)의 상태: s = status.js 의 장 상태, now = 오늘 거래일의 때(쉬는 날이면 null), next = 아직 안 열린 가장 가까운 정규장
function mkcState(ms) {
  const et = mkcS.zoneParts(new Date(ms), MKC_NY), s = mkcS.sessionOf(et.ymd, et.min), now = mkcS.isTradingDay(et.ymd) ? mkcDay(et.ymd) : null;
  return { et, s, now, next: mkcDays(et.ymd, 2).map(mkcDay).find(x => x.open > ms) || null };
}
// 남은 시간: 올림한 분으로 "3일 20시간" · "2시간 5분" · "40분"
function mkcLeft(ms) { const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), r = m % 60; return d ? d + "일" + (h ? " " + h + "시간" : "") : h ? h + "시간" + (r ? " " + r + "분" : "") : r + "분"; }
const mkcP2 = n => String(n).padStart(2, "0"), mkcHm = ms => { const p = mkcS.zoneParts(new Date(ms), MKC_KR); return mkcP2(Math.floor(p.min / 60)) + ":" + mkcP2(p.min % 60); };
const mkcMd = ymd => +ymd.slice(5, 7) + "/" + +ymd.slice(8) + "(" + "일월화수목금토"[new Date(ymd + "T00:00:00Z").getUTCDay()] + ")";
// 한국시간 글: 오늘이면 "오늘 23:30", 내일이면 "내일 06:00", 그 밖은 "12/28(월) 23:30"
function mkcAt(ms, nowMs) {
  const a = mkcS.zoneParts(new Date(ms), MKC_KR).ymd, t = mkcS.zoneParts(new Date(nowMs), MKC_KR).ymd;
  return (a === t ? "오늘" : a === mkcS.shiftDay(t, 1) ? "내일" : mkcMd(a)) + " " + mkcHm(ms);
}
// 맨 위 한 줄 {dot, head, text, left}
function mkcLine(ms) {
  const S = mkcState(ms), n = S.next, open = n ? "정규장 " + mkcAt(n.open, ms) + " 열림" : "", left = n ? mkcLeft(n.open - ms) + " 뒤" : "";
  if (S.s === "regular") return { dot: "on", head: "정규장 열림", text: mkcAt(S.now.close, ms) + "에 끝남" + (S.now.early ? "(조기 폐장)" : ""), left: mkcLeft(S.now.close - ms) + " 남음" };
  if (S.s === "pre") return { dot: "side", head: "프리마켓", text: open, left };
  if (S.s === "after") return { dot: "side", head: "애프터마켓", text: open, left };
  return { dot: "off", head: S.s === "holiday" ? (mkcWeekend(S.et.ymd) ? "주말 휴장" : mkcName(S.et.ymd) + " 휴장") : "장 닫힘", text: open, left };
}
// 시간표: 오늘(동부 날짜, 애프터마켓까지 끝났으면 다음 날)부터 n 거래일 + 그 사이 평일 휴장. [{d, off, name} | {d, early, name, …mkcDay}]
function mkcTable(ms, n) {
  const et = mkcS.zoneParts(new Date(ms), MKC_NY), out = []; let c = 0;
  for (let d = et.ymd, i = 0; c < n && i < 60; d = mkcS.shiftDay(d, 1), i++) {
    if (!mkcS.isTradingDay(d)) { if (!mkcWeekend(d)) out.push({ d, off: true, name: mkcName(d) }); continue; }
    const x = mkcDay(d); if (x.end <= ms) continue;
    c++; out.push(Object.assign(x, { off: false, name: x.early ? mkcName(d) : "" }));
  }
  return out;
}
// after 다음 날부터 평일 휴장 · 조기 폐장 k 개(until 까지만 안다)
function mkcOffs(after, k, until) { const out = []; for (let d = mkcS.shiftDay(after, 1); out.length < k && d <= until; d = mkcS.shiftDay(d, 1)) { if (mkcWeekend(d)) continue; const t = mkcS.isTradingDay(d); if (!t || mkcS.closeMinute(d) !== 960) out.push({ d, early: t, name: mkcName(d) }); } return out; }
// 한국시간으로 본 정규장 시작이 바뀌는 첫 거래일(미국 서머타임) → {d, open, close, summer}
function mkcShift(ms) {
  const et = mkcS.zoneParts(new Date(ms), MKC_NY); let was = null;
  for (let d = et.ymd, i = 0; i < 300; d = mkcS.shiftDay(d, 1), i++) { if (!mkcS.isTradingDay(d)) continue; const x = mkcDay(d), h = mkcHm(x.open); if (was && h !== was) return { d, open: h, close: mkcHm(mkcMs(d, 960)), summer: h === "22:30" }; was = h; }
  return null;
}
// 큰 일정 고르기(날짜순). ev = events.json, div = dividends.json, syms = 관심종목, starsOf(일정) = 중요도. 배당락은 회사가 발표한 것만.
// [{d: 미국 날짜, ms: 발표 순간 | null, mine, t: 글, w: 시각을 모를 때의 말}]. 휴장·조기 폐장은 시간표에 이미 있어 뺀다
function mkcEvents(ev, div, syms, starsOf) {
  const D = /^\d{4}-\d{2}-\d{2}$/, has = new Set(syms), out = [];
  (ev && Array.isArray(ev.items) ? ev.items : []).forEach(x => {
    if (!x || !D.test(x.date) || typeof x.title !== "string") return;
    const hm = /^(\d{2}):(\d{2})$/.exec(x.time_et || ""), ms = hm ? mkcMs(x.date, +hm[1] * 60 + +hm[2]) : null;
    if (x.kind === "earn") { if (has.has(x.sym)) out.push({ d: x.date, ms, mine: true, t: x.sym + " 실적 발표", w: { pre: "장 시작 전", post: "장 마감 뒤" }[x.when] || "시각 미정" }); }
    else if ((x.kind === "econ" || x.kind === "fed") && starsOf(x) >= 3) out.push({ d: x.date, ms, mine: false, t: x.title, w: "시각 미정" });
  });
  const S = div && div.symbols || {};
  has.forEach(s => (S[s] && Array.isArray(S[s].history) ? S[s].history : []).forEach(q => { if (q && D.test(q.ex) && q.amount > 0) out.push({ d: q.ex, ms: null, mine: true, t: s + " 배당락", w: "" }); }));
  return out.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.ms || Infinity) - (b.ms || Infinity) || 0);
}
// 일정 앞에 적는 때: 한국 날짜가 base 와 다르면 날짜도. 시각을 모르면 w
function mkcWhen(x, base) { if (x.ms == null) return x.w; const k = mkcS.zoneParts(new Date(x.ms), MKC_KR).ymd; return (k === base ? "" : mkcMd(k) + " ") + mkcHm(x.ms); }
if (typeof module !== "undefined") module.exports = { mkcEvents, mkcWhen, mkcMs, mkcDay, mkcDays, mkcName, mkcState, mkcLeft, mkcAt, mkcLine, mkcTable, mkcOffs, mkcShift };

if (typeof document !== "undefined") (function () {
  const anchor = document.getElementById("dsBtn"); if (!anchor) return;
  const css = document.createElement("style");
  css.textContent = "#mkcBtn{display:flex;flex-wrap:nowrap;align-items:center;gap:8px;width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:12px;font-size:13px;text-align:left;margin-top:-6px}"
    + "#mkcBtn i{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--muted)}#mkcBtn i.on{background:var(--up)}#mkcBtn i.side{background:var(--ma20)}"
    + "#mkcBtn>span{flex:1 1 auto;min-width:0}#mkcBtn b{font-weight:600;margin-right:6px}#mkcBtn em{font-style:normal;color:var(--soft);display:inline-block}#mkcBtn small{flex:0 0 auto;font-size:12px;color:var(--soft);white-space:nowrap}"
    + "#mkcBox{display:flex;flex-direction:column;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:-8px;font-size:13px}#mkcBox[hidden]{display:none}#mkcBox h2{margin:0;font-size:14px;font-weight:600}#mkcBox p{margin:0;color:var(--soft);line-height:1.55}"
    + "#mkcBox table{width:100%;border-collapse:collapse}#mkcBox th,#mkcBox td{padding:8px 6px 8px 0;border-top:1px solid var(--line);text-align:left;font-size:13px;font-weight:400;vertical-align:top}#mkcBox th:first-child{white-space:nowrap;width:1%;padding-right:14px}#mkcBox thead th{border-top:0;color:var(--muted);font-size:12px}#mkcBox td small{display:block;color:var(--soft);font-size:12px}#mkcBox .mkcoff{color:var(--ma5)}#mkcBox .mkcev{display:block;margin-top:3px;font-size:12.5px;font-weight:400;line-height:1.45}#mkcBox .mkcev b{font-weight:500;color:var(--soft);margin-right:6px}#mkcBox .mkcev i{font-style:normal;font-size:11px;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:1px 6px;margin-left:6px;white-space:nowrap}#mkcBox button{align-self:flex-start;min-height:44px;padding:8px 14px;border:1px solid var(--line);border-radius:999px;font-size:13px}#mkcBox tr.mkcnow{font-weight:600}#mkcBox tr.mkcnow th,#mkcBox tr.mkcnow td{font-weight:600}";
  document.head.appendChild(css);
  const mk = (p, t, x, c) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (p) p.appendChild(e); return e; };
  const btn = mk(null, "button"); btn.type = "button"; btn.id = "mkcBtn"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "mkcBox");
  const dot = mk(btn, "i"); dot.setAttribute("aria-hidden", "true");
  const mid = mk(btn, "span"), head = mk(mid, "b"), text = mk(mid, "em"), left = mk(btn, "small");
  const box = mk(null, "section"); box.id = "mkcBox"; box.hidden = true; box.setAttribute("aria-label", "장 시간표");
  anchor.parentNode.insertBefore(btn, anchor); anchor.parentNode.insertBefore(box, anchor);
  let key = "";
  const E = { state: "idle", ev: null, div: null };   // 일정: idle → loading → ok | failed(다시 펼치면 다시 읽는다)
  async function load() {
    if (E.state === "loading" || E.state === "ok") return; E.state = "loading";
    const get = async f => { const r = await fetch(f, { cache: "no-store" }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    try { E.div = await get("data/dividends.json"); } catch (e) { E.div = null; }
    try { const d = await get("data/events.json"); if (!Array.isArray(d.items)) throw new Error("items"); E.ev = d; E.state = "ok"; } catch (e) { E.state = "failed"; }
    safe();
  }
  const mySyms = () => { try { return typeof watchReady !== "undefined" && !watchReady ? null : watchItems(order, W.docs).map(x => x.sym); } catch (e) { return null; } };   // null = 아직 모름
  const evLine = (p, x, base, day) => { const s = mk(p, "span", null, "mkcev"), w = mkcWhen(x, base); if (day || w) mk(s, "b", ((day ? (x.ms == null ? "미국 " + mkcMd(x.d) + " " : "") : "") + w).trim()); s.appendChild(document.createTextNode(x.t)); if (x.mine) mk(s, "i", "내 관심종목"); };
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function table(now) {
    const S = mkcState(now), rows = mkcTable(now, MKC_ROWS), last = rows[rows.length - 1].d, offs = mkcOffs(last, MKC_OFFS, CALENDAR_UNTIL), sh = mkcShift(now);
    const syms = mySyms(), k = JSON.stringify([E.state, !!E.div, syms, S.s, S.et.ymd, rows[0].d, mkcS.zoneParts(new Date(now), MKC_KR).ymd]); if (k === key) return; key = k;   // 상태나 날이 바뀔 때만 다시 그린다
    const evs = E.state === "ok" ? mkcEvents(E.ev, E.div, syms || [], x => { try { return calStars(x, 0).n; } catch (e) { return 0; } }) : [];
    box.textContent = "";
    mk(box, "h2", "장 시간표 (한국시간)");
    if (S.now && S.s !== "closed") mk(box, "p", "오늘 장(미국 " + mkcMd(S.et.ymd) + "): 프리마켓 " + mkcHm(S.now.pre) + " → 정규장 " + mkcHm(S.now.open) + " ~ " + mkcHm(S.now.close) + " → 애프터마켓 " + mkcHm(S.now.end) + "까지" + (S.now.early ? " (조기 폐장)" : ""));
    const t = mk(box, "table"), hr = mk(mk(t, "thead"), "tr"); ["미국 날짜", "정규장 · 큰 일정(한국시간)"].forEach(x => { mk(hr, "th", x).scope = "col"; });
    const tb = mk(t, "tbody");
    rows.forEach(x => {
      const tr = mk(tb, "tr", null, S.s === "regular" && x.d === S.et.ymd ? "mkcnow" : ""), th = mk(tr, "th", mkcMd(x.d)); th.scope = "row"; const td = mk(tr, "td");
      const mine = evs.filter(v => v.d === x.d);
      if (x.off) { mk(td, "span", "휴장 · " + x.name, "mkcoff"); mine.forEach(v => evLine(td, v, x.d)); return; }
      const o = mkcS.zoneParts(new Date(x.open), MKC_KR).ymd, c = mkcS.zoneParts(new Date(x.close), MKC_KR).ymd;
      mk(td, "span", mkcMd(o) + " " + mkcHm(x.open) + " ~ " + (c === o ? "" : mkcMd(c) + " ") + mkcHm(x.close));
      if (x.early) mk(td, "small", "조기 폐장 · " + x.name).classList.add("mkcoff");
      mine.forEach(v => evLine(td, v, o));
    });
    if (E.state === "ok") {
      const later = evs.filter(v => v.d > last).slice(0, MKC_LATER), p = mk(box, "div");
      mk(p, "b", later.length ? "그 뒤 가까운 큰 일정" : "그 뒤로 저장된 큰 일정이 없습니다."); later.forEach(v => evLine(p, v, "", true));
      const all = mk(box, "button", "일정 탭에서 모두 보기"); all.type = "button"; all.addEventListener("click", () => { const b = document.querySelector('#tabs [data-tab="calendar"]'); if (!b) return; btn.click(); b.click(); b.scrollIntoView({ block: "start" }); });   // 접고 일정 탭으로
      mk(box, "p", "큰 일정 = 경제 지표 · 연준은 일정 탭 중요도 별 3개 이상, 회사 일정은 내 관심종목의 실적과 발표된 배당락만. 일정 목록은 " + (E.ev.updated_at_kst || "날짜 미확인") + "에 저장한 것이고, 실적 날짜는 회사가 확정하기 전이면 바뀔 수 있습니다." + (syms ? "" : " 관심종목을 아직 읽지 못해 회사 일정은 빠져 있습니다.") + (E.div ? "" : " 배당 파일을 읽지 못해 배당락은 빠져 있습니다."));
    } else mk(box, "p", E.state === "failed" ? "일정 파일을 읽지 못해 큰 일정은 빠져 있습니다. 접었다가 다시 펼치면 다시 읽습니다." : "큰 일정을 불러오는 중…");
    if (offs.length) mk(box, "p", "그 뒤 쉬는 날: " + offs.map(x => mkcMd(x.d) + " " + x.name + (x.early ? "(조기 폐장)" : "")).join(" · ") + " — 미국 날짜");
    if (sh) mk(box, "p", "미국 서머타임이 " + (sh.summer ? "시작되면" : "끝나면") + " 미국 날짜 " + mkcMd(sh.d) + " 장부터 정규장이 한국시간 " + sh.open + " ~ " + sh.close + "로 바뀝니다.");
    if (last > CALENDAR_UNTIL) mk(box, "p", CALENDAR_UNTIL + " 뒤로는 휴장일 목록이 없어 주말만 뺐습니다.");
    mk(box, "p", "출처: 뉴욕증권거래소가 발표한 2026 ~ 2028년 휴장일과 장 시간. 갑작스러운 임시 휴장이나 거래 중단은 담지 못합니다. 한국 증권사의 주간거래와 프리마켓 · 애프터마켓 주문 시간은 증권사마다 다릅니다.");
  }
  function paint() {
    const now = Date.now(), L = mkcLine(now), open = !box.hidden;
    if (dot.className !== L.dot) dot.className = L.dot;
    put(head, L.head); put(text, L.text); put(left, L.left + (open ? " ▴" : " ▾"));
    if (open) table(now);
  }
  const safe = () => { try { paint(); } catch (e) { btn.hidden = true; box.hidden = true; } };   // 시간대 자료가 없는 기기면 줄을 숨긴다
  btn.addEventListener("click", () => { box.hidden = !box.hidden; btn.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) { key = ""; load(); } safe(); });
  setInterval(() => { if (!document.hidden) safe(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) safe(); });
  safe();
})();
