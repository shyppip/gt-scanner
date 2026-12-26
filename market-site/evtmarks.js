// evtmarks.js — 차트 탭 실시간 차트의 "실적 · 배당 · 분할" 표시 (2026-12-24 개발 작업).
// 지난 실적 발표일(data/earn_days.json, SEC 공시 접수 시각) · 배당락일(data/dividends.json, 회사가 발표한 것만) · 주식 분할일(data/index.json 의 splits)을 그날 봉 아래 "실" · "배" · "분" 표로 찍고, 차트 아래에 목록을 보인다.
// 자리: 3개월 · 1년은 그날 봉, 5년은 그날이 든 주. 분봉 · 5일 · 1개월은 실적이면 발표 시각(미국 동부)이 든 봉, 배당락 · 분할이면 그날 정규장이 열린 09:30 이 든 봉. 그날 봉이 없으면 옆 날로 옮기지 않고 찍지 않는다.
// 장 마감 뒤 발표는 발표한 날 봉에 찍으므로 가격 반응은 다음 거래일 봉에 나온다 — 화면에 그렇게 적는다(빼지 말 것). 반응 %는 earnmove.js 의 emvMoves 를 그대로 부른다("실적 발표 때 움직임" 칸과 늘 같은 값).
// 지난 일을 옮겨 보일 뿐이다 — 예측, 매수·매도 판단을 만들지 않는다. 다음 실적 발표일은 확정된 자료가 아니라 여기서 다루지 않는다(일정 탭). 커넥터·db 를 부르지 않는다. 글자는 textContent 로만.
// intraday.js 의 draw() 가 evtDraw 를, readout() 이 evtRead 를 부른다. 없거나 실패해도 차트는 그대로다. 켜고 끔은 localStorage "chart-events"(EVT_KEY). mytrades.js 다음, mybackup.js 앞에 불러온다. evtList · evtPlace · evtMarks 는 node 로 테스트할 수 있다.
const EVT_KEY = "chart-events", EVT_KINDS = { earn: ["실", "실적 발표", "#F5A3D7"], div: ["배", "배당락", "#8FE3E0"], split: ["분", "주식 분할", "#E8E8E8"] };
// 한 종목의 일 → [{k, d 미국 날짜, at 발표 시각(실적), when, amt 주당 배당금(적힌 그대로), pay 지급일, ratio}] (옛날이 앞)
function evtList(sym, earn, div, splits) {
  const own = (o, k) => (o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null), day = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d), out = [];
  const E = own(earn && earn.items, sym), D = own(div && div.symbols, sym);
  ((E && E.days) || []).forEach(x => { if (x && day(x.d)) out.push({ k: "earn", d: x.d, at: /^\d{2}:\d{2}$/.test(x.at_et) ? x.at_et : "", when: x.when }); });
  ((D && D.history) || []).forEach(x => { if (x && day(x.ex) && x.amount > 0) out.push({ k: "div", d: x.ex, amt: +x.amount, pay: day(x.pay) ? x.pay : "" }); });
  (Array.isArray(splits) ? splits : []).forEach(x => { if (x && day(x.date) && x.ratio > 0) out.push({ k: "split", d: x.date, ratio: +x.ratio }); });
  return out.sort((a, b) => (a.d !== b.d ? (a.d < b.d ? -1 : 1) : a.k < b.k ? -1 : 1));
}
// 일 e 가 놓일 봉 번호. rows = [{t: "YYYY-MM-DD HH:MM:SS"(뉴욕)}] 옛날이 앞, kind = "week" | "day" | "intra". 앞이면 -1, 뒤면 -2, 그날 봉이 없으면 -3
function evtPlace(rows, e, kind) {
  const n = rows.length, day = i => rows[i].t.slice(0, 10), hm = i => rows[i].t.slice(11, 16); if (!n) return -3;
  let k = -1; for (let i = 0; i < n && day(i) <= e.d; i++) k = i;
  if (k < 0) return -1;
  if (kind === "week") return (Date.parse(e.d) - Date.parse(day(k))) / 86400000 < 7 ? k : k === n - 1 ? -2 : -3;
  if (day(k) !== e.d) return k === n - 1 ? -2 : -3;
  if (kind === "day") return k;
  let a = k; while (a > 0 && day(a - 1) === e.d) a--;
  const at = e.k === "earn" && e.at ? e.at : "09:30";
  if (a === 0 && hm(0) > at && hm(0) > "09:30") return -1;   // 받은 봉이 그날 중간부터라 그 시각의 봉이 없다
  let i = a; for (let j = a; j <= k; j++) if (hm(j) <= at) i = j;   // 그 시각이 든 봉(1시간봉이면 09:30 은 09:00 봉)
  return i;
}
// rows = 받은 봉 전부, from · n = 그중 보이는 구간. {marks: [{i 보이는 구간 안 번호, e}], before, after, none}
function evtMarks(list, rows, kind, from, n) {
  const out = { marks: [], before: 0, after: 0, none: 0 };
  list.forEach(e => { const p = evtPlace(rows, e, kind); if (p === -3) { out.none++; return; } if (p === -1 || (p >= 0 && p < from)) { out.before++; return; } if (p === -2 || p >= from + n) { out.after++; return; } out.marks.push({ i: p - from, e }); });
  return out;
}
if (typeof module !== "undefined") module.exports = { evtList, evtPlace, evtMarks };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const rt = document.getElementById("rtBox"); if (!rt) return;
  const KIND = { "3mo": "day", "1y": "day", "5y": "week" }, WHEN = { after: "장 마감 뒤", before: "개장 전", during: "장중" }, SIZE = 13;
  const symNow = () => (typeof state !== "undefined" && state.sym) || "", ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", usd = v => "$" + (v < 0.1 ? String(+v.toFixed(5)) : v.toFixed(Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 3 : 2));
  let show = true; try { show = localStorage.getItem(EVT_KEY) !== "0"; } catch (e) { /* 기억만 못 함 */ }
  const F = { earn: null, div: null, bad: [], state: "idle" }; let open = false, info = null, last = [], painted = "", memo = { key: "", list: [] };
  async function load() {
    F.state = "loading";
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    try { F.earn = await (typeof window.emvDays === "function" ? window.emvDays() : get("data/earn_days.json")); } catch (e) { F.bad.push("실적 발표일"); }
    try { F.div = await get("data/dividends.json"); } catch (e) { F.bad.push("배당"); }
    F.state = "ok"; if (typeof window.rtRedraw === "function") window.rtRedraw(); safe();
  }
  function listOf(sym) {
    const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === sym) : null, key = [sym, F.state, JSON.stringify((m && m.splits) || null)].join("|");
    if (memo.key !== key) memo = { key, list: evtList(sym, F.earn, F.div, m && m.splits) }; return memo.list;
  }
  const what = e => (e.k === "earn" ? "실적 발표" + (WHEN[e.when] ? "(" + WHEN[e.when] + ")" : "") : e.k === "div" ? "배당락 주당 " + usd(e.amt) : "주식 분할 " + e.ratio + ":1");
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style"), B = "#evtBox";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}" + B + "[hidden]{display:none}"
    + B + " .evh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}" + B + " .evh b{font-size:14px;font-weight:600}" + B + " .evh .tog{min-height:36px}" + B + " .evh .tog[aria-pressed=\"true\"]{color:var(--ink);border-color:var(--soft)}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .evw{color:var(--ma5)}" + B + " p.evf{font-size:12px;color:var(--muted)}"
    + B + " .evk{display:flex;flex-wrap:wrap;gap:4px 14px}" + B + " .evk span{display:inline-flex;align-items:center;gap:6px}" + B + " i{font-style:normal;font-size:11px;font-weight:600;line-height:16px;width:16px;text-align:center;border-radius:4px;color:#0E1A2B;flex:none}"
    + B + " ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}" + B + " li{background:var(--bg);border-radius:10px;padding:8px 10px;display:grid;grid-template-columns:16px 62px minmax(0,1fr);gap:2px 8px;align-items:center;font-size:13.5px}" + B + " li small{grid-column:3;font-size:12px;color:var(--soft)}" + B + " .wbtn{align-self:flex-start;min-height:40px}";
  document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "evtBox"; box.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "실적 발표 · 배당락 · 주식 분할 표시");
  rt.insertBefore(box, document.getElementById("rtStatsCap"));
  const badge = (to, k) => { const i = el(to, "i", "", EVT_KINDS[k][0]); i.style.background = EVT_KINDS[k][2]; i.setAttribute("aria-hidden", "true"); };

  function paint() {
    const sym = symNow(); if (sym && F.state === "idle") { load(); return; }
    const L = sym && F.state === "ok" ? listOf(sym) : [], I = info && info.sym === sym ? info : null, bk = typeof books !== "undefined" ? books[sym] : null, bad = F.state === "ok" ? F.bad : [];
    const lastDay = bk && bk.rows && bk.rows.length ? bk.rows[bk.rows.length - 1].d : "", key = JSON.stringify([sym, L, I, show, open, bad, lastDay]); if (key === painted) return; painted = key;
    box.textContent = ""; box.hidden = !L.length && !(bad.length && sym); if (box.hidden) return;
    const h = el(box, "div", "evh"); el(h, "b", "", "실적 · 배당 · 분할 · " + sym);
    if (L.length) { const t = el(h, "button", "tog", "차트에 보이기"); t.type = "button"; t.id = "evtShow"; t.setAttribute("aria-pressed", String(show)); }
    if (bad.length) el(box, "p", "evw", bad.join(" · ") + " 자료를 읽지 못해 빠져 있습니다. 화면을 다시 열어 주세요.");
    if (!L.length) return;
    const today = typeof rtEtStr === "function" ? rtEtStr(Date.now()).slice(0, 10) : new Date().toISOString().slice(0, 10), next = L.filter(e => e.d > today);
    const ks = Object.keys(EVT_KINDS).filter(k => L.some(e => e.k === k)), p = el(box, "p", "evk");
    ks.forEach(k => { const s = el(p, "span"); badge(s, k); s.appendChild(document.createTextNode(EVT_KINDS[k][1])); });
    next.forEach(e => el(box, "p", "", "예정: " + ymd(e.d) + " " + what(e) + (e.pay ? " · 지급 " + ymd(e.pay) : "")));
    if (show && I) {
      if (!I.n) el(box, "p", "", "지금 보이는 기간에는 찍을 날이 없습니다." + (I.iv !== "1y" && I.iv !== "5y" ? " 1년 차트에서 보세요." : ""));
      else if (I.after) el(box, "p", "", "장 마감 뒤 발표는 발표한 날에 찍습니다. 가격 반응은 그다음 거래일부터 나옵니다.");
      if (I.thin) el(box, "p", "", "자리가 좁은 곳은 글자 없이 같은 색의 가는 막대로 찍었습니다. 확대하면 글자가 보입니다.");
      if (I.none) el(box, "p", "evw", I.none + "건은 그날의 봉이 없어 찍지 못했습니다.");
      const S = ks.filter(k => k !== "split").map(k => [k, L.find(e => e.k === k).d]).filter(x => I.from && I.from < x[1]);
      if (S.length) el(box, "p", "", S.map(x => EVT_KINDS[x[0]][1] + "일은 " + ymd(x[1])).join(", ") + "부터 모아 둔 것만 있어, 그 앞은 비어 있습니다.");
    } else if (show) el(box, "p", "", "차트를 받으면 그날 봉 아래에 찍힙니다.");
    const b = el(box, "button", "wbtn", open ? "목록 접기" : "날짜 목록 " + L.length + "건 보기"); b.type = "button"; b.id = "evtMore"; b.setAttribute("aria-expanded", String(open));
    if (open) {
      const E = L.filter(e => e.k === "earn"), mv = {}; if (E.length && lastDay && typeof emvMoves === "function") emvMoves(E, bk.rows, E.length).forEach(x => { mv[x.d] = x; });
      const ul = el(box, "ul");
      L.slice().reverse().forEach(e => {
        const li = el(ul, "li"); badge(li, e.k); el(li, "span", "num", ymd(e.d)); el(li, "span", "", what(e) + (e.d > today ? " · 예정" : ""));
        if (e.k === "earn") { const m = mv[e.d], t = e.at ? "미국 동부 " + e.at + " 접수" : ""; el(li, "small", "", [t, !m ? "" : m.wait ? "반응을 볼 종가가 아직 저장되지 않음" : (e.when === "after" ? "다음 거래일" : "그날") + " 종가 " + pct(m.move)].filter(Boolean).join(" · ")); }
        if (e.k === "div" && e.pay) el(li, "small", "", "지급일 " + ymd(e.pay));
      });
      const D = F.div && F.div.symbols && F.div.symbols[sym], none = F.div && Array.isArray(F.div.checked_none) && F.div.checked_none.includes(sym);
      el(box, "p", "evf", "날짜는 모두 미국 날짜입니다. " + [E.length ? "실적: SEC 공시 접수 시각, " + String(F.earn.collected_at_kst || "") + " 모음." : "", D ? "배당: " + String(D.source || "").split(" ").slice(0, 2).join(" ") + ", " + String(D.fetched_kst || F.div.updated_at_kst || "") + " 받음. 주당 금액은 그때 적힌 그대로(분할 조정 안 함)." : none ? "배당 기록은 없는 것으로 확인했습니다." : F.div ? "배당 기록은 확인하지 못한 종목입니다." : ""].filter(Boolean).join(" "));
    }
    el(box, "p", "evf", "지난 일을 차트에 옮겨 보일 뿐 매수·매도 신호가 아닙니다. 다음 실적 발표 예정일은 일정 탭에 있습니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } };
  box.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.id === "evtShow") { show = !show; try { localStorage.setItem(EVT_KEY, show ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } if (typeof window.rtRedraw === "function") window.rtRedraw(); }
    if (b.id === "evtMore") open = !open;
    safe(); const f = document.getElementById(b.id); if (f) f.focus({ preventScroll: true });
  });
  // intraday.js 의 draw() 가 부른다. c = {sym, iv, al, all 받은 봉 전부, from 보이는 첫 봉 번호, n 보이는 봉 수, x(i), plotW, padT, plotH, bottom 거래량 칸 아래 끝}
  window.evtDraw = function (g, c) {
    last = []; info = null; const L = F.state === "ok" ? listOf(c.sym) : [];
    if (!show || !L.length || !c.n) { setTimeout(safe, 0); return; }
    const M = evtMarks(L, c.all, (c.al && KIND[c.iv]) || "intra", c.from, c.n), row = { earn: 0, div: 1, split: 2 }, px = {}; let thin = false; last = M.marks;
    const tz = window.tszK || 1, sz = Math.round(SIZE * tz); g.save(); g.font = "600 " + 10 * tz + "px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    M.marks.forEach(m => {
      const K = EVT_KINDS[m.e.k], x0 = c.x(m.i), x = Math.max(sz / 2, Math.min(c.plotW - sz / 2, x0)), y = c.bottom - sz / 2 - row[m.e.k] * (sz + 1), tight = px[m.e.k] != null && x - px[m.e.k] < sz + 1, w = tight ? 4 : sz; if (tight) thin = true;
      if (m.e.k !== "div") { g.strokeStyle = K[2]; g.globalAlpha = 0.4; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(Math.round(x0) + 0.5, c.padT); g.lineTo(Math.round(x0) + 0.5, y - sz / 2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      g.fillStyle = "#0E1A2B"; g.fillRect(x - w / 2 - 1, y - sz / 2 - 1, w + 2, sz + 2); g.fillStyle = K[2]; g.fillRect(x - w / 2, y - sz / 2, w, sz);
      if (!tight) { g.fillStyle = "#0E1A2B"; g.fillText(K[0], x, y + 0.5); px[m.e.k] = x; }
    });
    g.restore(); info = { sym: c.sym, iv: c.iv, n: M.marks.length, none: M.none, thin, after: M.marks.some(m => m.e.k === "earn" && m.e.when === "after"), from: c.all[c.from].t.slice(0, 10) }; setTimeout(safe, 0);
  };
  window.evtRead = i => last.filter(m => m.i === i).map(m => " · " + what(m.e) + (KIND[info && info.iv] === "week" ? " " + ymd(m.e.d) : "")).join("");
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); safe(); return v; }; }   // 종목이 바뀌면(mytrades.js 와 같은 방식)
  document.addEventListener("books-ready", safe); safe();
})();
