// pricelines.js — 차트 탭 실시간 차트의 "내 가격선" (2026-12-20 02:32 개발 작업).
// 종목마다 사용자가 직접 적은 가격(예: 내 평단가, 눈여겨보는 가격)을 실시간 차트 위에 청록 점선으로 긋고,
// 그 가격이 기준가(지금 가격 또는 저장된 마지막 종가)에서 몇 % 떨어져 있는지, 저장된 일봉에서 마지막으로 그 가격을 지난 날이 언제인지 보여 준다.
// 저장: 이 기기(브라우저) localStorage "my-price-lines-v1" = { 티커: [{ p: 가격, t: 이름, at: 넣은 시각(ms) }] }, 종목마다 5개까지.
// 커넥터를 새로 부르지 않는다. 숫자는 사용자가 적은 값과 저장 일봉·차트가 이미 받은 가격으로 나눗셈만 한다. 예측·신호·추천은 만들지 않는다(고정 규칙 1-6).
// 글자는 모두 textContent 로 넣는다. intraday.js 의 draw() 가 plDraw 를 부르고(가격 눈금을 넘겨 줌), 선을 바꾸면 window.rtRedraw 로 차트를 다시 그린다.
// 계산만 하는 plParse·plName·plClean·plAdd·plDel·plDist·plLastTouch·plSide 는 node 로 require 해서 테스트할 수 있다.
// intraday.js 다음에 불러온다(index.html 의 <script src="pricelines.js"> 한 줄).
// 2026-12-26 03:3x: "적은 뒤 닿았나" — 선을 적은 날(미국 날짜) 다음 거래일부터의 확정 일봉에서 그 가격에 닿은 날을 센다(plSince). 적은 날 하루는 적기 전에 닿았는지 알 수 없어 세지 않는다.
// 2026-12-26 03:5x: 저장 일봉이 아직 없는 날과 지금 가격까지 본다(plNow). watchnow.js 가 1분마다 받는 값(마지막 두 거래일의 고가 · 저가 · 종가 + 지금 가격)을 읽을 뿐 커넥터를 더 부르지 않는다.
const PL_KEY = "my-price-lines-v1", PL_MAX = 5, PL_COLOR = "#5EE0D0";

// 적은 글자 → 가격(달러). "$1,234.50"·" 98.7 " 처럼 써도 된다. 0 이하·1,000만 달러 이상·숫자가 아니면 null. 1달러 미만은 소수 넷째, 그 밖은 둘째 자리까지
function plParse(s) {
  const t = String(s == null ? "" : s).replace(/[$,\s]/g, "");
  if (!/^\d*\.?\d+$/.test(t)) return null;
  const v = parseFloat(t); if (!isFinite(v) || v <= 0 || v >= 1e7) return null;
  const k = v < 1 ? 1e4 : 100; return Math.round(v * k) / k;
}
// 이름: 앞뒤 빈칸·겹친 빈칸 정리, 12글자까지(한글·영문 모두 글자 수)
function plName(s) { return Array.from(String(s == null ? "" : s).replace(/\s+/g, " ").trim()).slice(0, 12).join(""); }
// 저장된 값 정리: 모양이 틀린 것·같은 가격 겹침을 버리고, 가격 높은 순, 종목마다 PL_MAX 개까지
function plClean(o) {
  const out = {}; if (!o || typeof o !== "object" || Array.isArray(o)) return out;
  Object.keys(o).forEach(sym => {
    if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym) || !Array.isArray(o[sym])) return;
    const seen = new Set(), list = [];
    o[sym].forEach(x => { const p = x && plParse(x.p); if (p == null || seen.has(p)) return; seen.add(p); list.push(Object.assign({ p, t: plName(x.t), at: isFinite(x.at) ? +x.at : 0 }, /^20\d{2}-\d{2}-\d{2}$/.test(x.ok || "") ? { ok: x.ok } : {})); });   // ok = 이 날까지의 분할은 이미 반영한 가격(splitline.js)
    list.sort((a, b) => b.p - a.p); if (list.length) out[sym] = list.slice(0, PL_MAX);
  });
  return out;
}
// 더하기 → { ok, why: ""|"bad"|"dup"|"full", map }. map 은 새 객체(원본은 그대로)
function plAdd(map, sym, raw, name, now) {
  const m = plClean(map), p = plParse(raw), list = (m[sym] || []).slice();
  if (p == null) return { ok: false, why: "bad", map: m };
  if (list.some(x => x.p === p)) return { ok: false, why: "dup", map: m };
  if (list.length >= PL_MAX) return { ok: false, why: "full", map: m };
  list.push({ p, t: plName(name), at: now || 0 }); m[sym] = list; return { ok: true, why: "", map: plClean(m) };
}
// 빼기: 그 종목에서 가격 p 인 선을 지운다(새 객체)
function plDel(map, sym, p) {
  const m = plClean(map); if (!m[sym]) return m;
  m[sym] = m[sym].filter(x => x.p !== +p); if (!m[sym].length) delete m[sym]; return m;
}
// 선이 기준가에서 몇 % 떨어져 있나(선 ÷ 기준가 − 1). 기준가가 없으면 null
function plDist(p, ref) { return p > 0 && ref > 0 ? (p / ref - 1) * 100 : null; }
// 저장 일봉(오래된 날이 앞, {d,h,l,c})에서 장중 저가 ≤ p ≤ 고가 였던 마지막 날. 확정 전 봉(live)은 뺀다.
// → { day, ago(마지막 확정일에서 몇 거래일 전, 0 = 마지막 날) } 또는 한 번도 없으면 { day: null, side: "above"|"below"(저장 기간 최고가보다 위 / 최저가보다 아래), hi, lo, from, to }
function plLastTouch(rows, p) {
  const rs = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.h > 0 && r.l > 0);
  if (!rs.length || !(p > 0)) return null;
  for (let i = rs.length - 1; i >= 0; i--) if (rs[i].l <= p && p <= rs[i].h) return { day: rs[i].d, ago: rs.length - 1 - i };
  let hi = -Infinity, lo = Infinity; rs.forEach(r => { hi = Math.max(hi, r.h); lo = Math.min(lo, r.l); });
  return { day: null, side: p > hi ? "above" : "below", hi, lo, from: rs[0].d, to: rs[rs.length - 1].d };
}
// 차트에 보이는 가격 범위(lo~hi) 안인지
function plSide(p, lo, hi) { return p > hi ? "above" : p < lo ? "below" : "in"; }
// 관심종목 줄에 보일 "가장 가까운 내 가격선"(2026-12-20 02:51 개발 작업). list = 그 종목의 선들, ref = 기준가.
// → { p, t, dist(선 ÷ 기준가 − 1, %), n(선 수), above(기준가보다 위인 선 수), below(아래인 선 수) } 또는 선·기준가가 없으면 null. 거리가 같으면 먼저 나온 선(가격 높은 쪽)
function plNearest(list, ref) {
  const ls = (Array.isArray(list) ? list : []).filter(x => x && x.p > 0);
  if (!ls.length || !(ref > 0)) return null;
  let best = null, above = 0, below = 0;
  ls.forEach(x => { const d = plDist(x.p, ref); if (d > 0) above++; else if (d < 0) below++; if (!best || Math.abs(d) < Math.abs(best.dist) - 1e-9) best = { p: x.p, t: x.t || "", dist: d }; });
  return Object.assign(best, { n: ls.length, above, below });
}
const PL_SINCE_DAYS = 10;   // 관심종목 탭에 "닿은 선"으로 보일 기간(최근 확정 일봉 수). 표시용 숫자이며 신호 기준이 아니다
function plEtDay(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); }
// 선을 적은 뒤 그 가격에 닿았나. rows = 저장 일봉(오래된 날이 앞), p = 일봉과 같은 기준의 가격, at = 적은 시각(ms).
// 적은 날(미국 날짜) 다음 날부터의 확정 일봉만 본다. 하루 범위 = 그날 저가~고가에 앞 거래일 종가까지 이은 것(밤사이 건너뛴 가격도 지난 것이므로).
// → null(적은 시각이나 가격이 없음) 또는 { day0, n(본 일봉 수), end(마지막 일봉), hits(닿은 날 수), first, last: null | { day, dir: "up"(앞 종가가 선 아래) | "down"(위) | "same", gap(장중에는 안 닿고 밤사이 건너뜀), ago }, side: 마지막 종가가 선보다 "above"|"below"|"same" }
function plSince(rows, p, at) {
  if (!(p > 0) || !(at > 0)) return null;
  const rs = (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && r.h > 0 && r.l > 0 && r.c > 0), day0 = plEtDay(at), o = { day0, n: 0, end: "", hits: 0, first: null, last: null, side: "" }, E = 1e-9;
  rs.forEach((r, i) => {
    if (r.d <= day0) return;
    const q = i ? rs[i - 1].c : r.o, lo = Math.min(r.l, q), hi = Math.max(r.h, q); o.n++; o.end = r.d; o.side = r.c > p + E ? "above" : r.c < p - E ? "below" : "same";
    if (p < lo - E || p > hi + E) return;
    o.hits++; const x = { day: r.d, dir: q < p - E ? "up" : q > p + E ? "down" : "same", gap: p < r.l - E || p > r.h + E, ago: rs.length - 1 - i }; if (!o.first) o.first = x; o.last = x;
  });
  return o;
}
// 가격선 칸에 적을 한 줄
function plSinceText(S) {
  if (!S) return "";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), from = "적은 날(미국 " + md(S.day0) + ") 뒤 ", side = S.side === "above" ? "선보다 위" : S.side === "below" ? "선보다 아래" : "선과 같음";
  if (!S.n) return from + "확정된 일봉이 이 화면에 아직 없어, 적은 뒤 닿았는지 알 수 없습니다.";
  if (!S.hits) return from + S.n + "거래일(~" + md(S.end) + ") 동안 닿지 않음 — 마지막 종가는 " + side;
  const how = S.first.dir === "up" ? "아래에서 올라와" : S.first.dir === "down" ? "위에서 내려와" : "앞 거래일 종가가 이 가격";
  return from + S.n + "거래일(~" + md(S.end) + ") 가운데 " + S.hits + "일 닿음 — 처음 " + md(S.first.day) + "(" + how + (S.first.gap ? ", 밤사이 건너뜀" : "") + ")" + (S.hits > 1 ? ", 마지막 " + md(S.last.day) : "") + " · 마지막 종가는 " + side;
}
// 저장 일봉 뒤 지금까지 그 가격에 닿았나. last = 저장된 마지막 확정 일봉 { d, c }(선과 같은 기준, 없으면 null), G = watchNowGet 의 값(price · at · live · bars · split · doubt), daysBetween(a, b) = a 다음 날부터 b 까지의 거래일 수.
// 적은 날(미국 날짜) 하루는 plSince 와 같은 까닭으로 세지 않는다. 앞 종가가 이어진 거래일의 것이 아니면, 그 종가가 적은 날이나 그 뒤의 것일 때만 "두 날 사이에 지남"으로 센다.
// → null(값이 없거나 적은 날 뒤의 값이 아님) 또는 { unsure: true }(분할이 의심됨) 또는 { days(본 날들), miss: null | [앞 날, 뒤 날](사이 일봉이 없음), hits: [{ day, dir, how: "in"|"gap"|"between"|"now", from }], side, price, at, live }
function plNow(last, G, p, at, daysBetween) {
  if (!(p > 0) || !(at > 0) || !G || !(G.price > 0) || !(G.at > 0) || !Array.isArray(G.bars) || !G.bars.length) return null;
  const day0 = plEtDay(at), dayN = plEtDay(G.at), E = 1e-9; if (dayN <= day0) return null;
  if (G.split || G.doubt) return { unsure: true };
  const got = G.bars.filter(b => !last || b.d > last.d).sort((a, b) => (a.d < b.d ? -1 : 1)), chain = (last ? [last] : []).concat(got), end = chain[chain.length - 1];
  if (!end || end.d > dayN) return null;
  for (let i = 1; i < chain.length; i++) if (Math.abs(chain[i].c / chain[i - 1].c - 1) >= 0.4) return { unsure: true };   // 40% 넘게 다르면 분할일 수 있다(고정 규칙 3-5)
  const o = { days: [], miss: null, hits: [], side: G.price > p + E ? "above" : G.price < p - E ? "below" : "same", price: G.price, at: G.at, live: !!G.live };
  const dirOf = q => (q < p - E ? "up" : q > p + E ? "down" : "same");
  chain.forEach((b, i) => {
    if ((last && !i) || b.d <= day0) return;
    const a = i ? chain[i - 1] : null, joined = !!a && (i >= 2 || !last || daysBetween(a.d, b.d) === 1), q = a && (joined || a.d >= day0) ? a.c : null; o.days.push(b.d);
    if (last && i === 1 && daysBetween(last.d > day0 ? last.d : day0, b.d) > 1) o.miss = [last.d > day0 ? last.d : day0, b.d];
    if (p >= b.l - E && p <= b.h + E) o.hits.push({ day: b.d, dir: q == null ? "" : dirOf(q), how: "in", from: "" });
    else if (q != null && p >= Math.min(q, b.l) - E && p <= Math.max(q, b.h) + E) o.hits.push({ day: b.d, dir: dirOf(q), how: joined ? "gap" : "between", from: a.d });
  });
  if (dirOf(end.c) !== "same" && p >= Math.min(end.c, G.price) - E && p <= Math.max(end.c, G.price) + E) o.hits.push({ day: dayN, dir: dirOf(end.c), how: "now", from: end.d });
  return o;
}
const PL_NOW_MS = 6 * 3600000, plNowWord = (at, now) => (now - at <= PL_NOW_MS ? "지금 가격" : "마지막 체결가");   // 장이 쉬어 6시간 넘게 지난 값은 "지금"이라고 적지 않는다(다른 칸과 같은 기준)
// 선마다 적을 짧은 한 줄. word = plNowWord 의 결과
function plNowText(N, word) {
  if (!N) return "";
  if (N.unsure) return "저장 일봉 뒤: 주식 분할이 있었을 수 있어 견주지 않았습니다.";
  const W = word || "지금 가격", md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), way = x => (x.dir === "up" ? "아래에서 올라와" : x.dir === "down" ? "위에서 내려와" : ""), par = a => { const t = a.filter(Boolean).join(", "); return t ? "(" + t + ")" : ""; };
  const hit = N.hits.map(x => (x.how === "between" ? md(x.from) + " 종가와 " + md(x.day) + " 사이에 지남" + par([way(x)]) : x.how === "now" ? W + (W === "지금 가격" ? "으로" : "로") + " 지남" + par([way(x)]) : md(x.day) + " 닿음" + par([way(x), x.how === "gap" ? "밤사이 건너뜀" : ""])));
  return "저장 일봉 뒤: " + (hit.length ? hit.join(" · ") : "닿지 않음") + " — " + W + (W === "지금 가격" ? "은" : "는") + " " + (N.side === "above" ? "선보다 위" : N.side === "below" ? "선보다 아래" : "선과 같음");
}
// 선 목록 위에 한 번만 적을 줄: 무엇으로 봤는지. L = 그 종목 선들의 plNow 결과, when = 그 가격의 시각 글자
function plNowBasis(L, when, word) {
  const ok = (L || []).filter(N => N && !N.unsure); if (!ok.length) return "";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10)), days = ok.reduce((m, N) => (N.days.length > m.length ? N.days : m), []), miss = ok.map(N => N.miss).filter(Boolean).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0], v = ok[0].price;
  return "'저장 일봉 뒤'는 " + (days.length ? days.map(md).join(" · ") + " 고가·저가와 " : "") + (word || "지금 가격") + " $" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 }) + "(" + when + ")로 봤습니다."
    + (miss ? " " + md(miss[0]) + " 뒤 " + md(miss[1]) + " 앞의 일봉은 없어, 그 사이 닿았다 돌아온 것은 알 수 없습니다." : "");
}
if (typeof module !== "undefined") module.exports = { plNow, plNowText, plNowWord, plNowBasis, PL_KEY, PL_MAX, PL_SINCE_DAYS, plParse, plName, plClean, plAdd, plDel, plDist, plLastTouch, plSide, plNearest, plEtDay, plSince, plSinceText };

if (typeof document !== "undefined") (function () {
  const rt = document.getElementById("rtBox"); if (!rt) return;
  const read = () => { try { return plClean(JSON.parse(localStorage.getItem(PL_KEY) || "{}")); } catch (e) { return {}; } };
  let saveOk = true;
  const write = m => { try { localStorage.setItem(PL_KEY, JSON.stringify(m)); saveOk = true; } catch (e) { saveOk = false; } };
  const showKey = "my-price-lines-show";
  let map = read(), show = true; try { show = localStorage.getItem(showKey) !== "0"; } catch (e) {}
  const P = { ref: null, refKind: "", painted: "" };   // 차트가 그릴 때 넘겨 준 기준가
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 });
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const symNow = () => (typeof state !== "undefined" && state.sym) || "";

  const st = document.createElement("style");
  st.textContent = ".plbox{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}"
    + ".plhead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}.plhead b{font-size:14px;font-weight:600}"
    + ".plhead b i{display:inline-block;width:14px;height:0;border-top:2px dashed " + PL_COLOR + ";vertical-align:middle;margin-right:6px}"
    + ".plform{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:end}"
    + ".plform label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
    + ".plform input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;width:100%;min-width:0;min-height:40px}"
    + ".plform input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + ".pllist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}"
    + ".pllist li{background:var(--bg);border-radius:10px;padding:8px 10px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center}"
    + ".pllist .pln{font-size:14px;font-weight:600;overflow-wrap:anywhere}.pllist .pln small{font-weight:400;color:var(--soft);margin-left:6px}"
    + ".pllist .pld{grid-column:1/2;font-size:12.5px;color:var(--soft);overflow-wrap:anywhere}.pllist .pld b{font-weight:600}"
    + ".pllist .up{color:var(--up)}.pllist .down{color:var(--down)}.pllist .wbtn{grid-column:2/3;grid-row:1/6;align-self:center}.pllist .plhit{color:var(--ink)}"
    + ".plnowb{margin:0;font-size:12.5px;color:var(--soft)}.plnowb:empty{display:none}.plmsg{margin:0;font-size:12.5px;color:var(--ma5)}.plmsg:empty{display:none}";
  document.head.appendChild(st);

  const box = el("div", "plbox"); box.id = "plBox"; box.setAttribute("aria-label", "내 가격선");
  const head = el("div", "plhead"), title = el("b"); title.appendChild(el("i")); const ttext = document.createTextNode("내 가격선"); title.appendChild(ttext); head.appendChild(title);
  const tog = el("button", "tog", "차트에 보이기"); tog.type = "button"; tog.id = "plShow"; head.appendChild(tog); box.appendChild(head);
  const form = el("form", "plform"); form.autocomplete = "off";
  const lp = el("label", "", "가격(달러)"), ip = el("input"); ip.id = "plPrice"; ip.type = "text"; ip.inputMode = "decimal"; ip.placeholder = "예: 120"; ip.title = "달러 가격, 예: 120.50"; ip.maxLength = 14; lp.appendChild(ip); form.appendChild(lp);
  const ln = el("label", "", "이름(안 써도 됨)"), iname = el("input"); iname.id = "plName"; iname.type = "text"; iname.placeholder = "예: 평단"; iname.title = "선 이름, 예: 평단가 · 목표가"; iname.maxLength = 24; ln.appendChild(iname); form.appendChild(ln);
  const add = el("button", "wbtn on", "추가"); add.type = "submit"; form.appendChild(add); box.appendChild(form);
  const msg = el("p", "plmsg"); msg.setAttribute("role", "status"); box.appendChild(msg);
  const nowP = el("p", "plnowb"); nowP.id = "plNowBasis"; box.appendChild(nowP);
  const ul = el("ul", "pllist"); box.appendChild(ul);
  const foot = el("p", "foot"); box.appendChild(foot);
  const before = document.getElementById("rtStatsCap"); rt.insertBefore(box, before || null);

  // 분할(splitline.js): 저장 일봉이 아직 분할 앞 값일 때 이 선의 가격에 곱할 비율(보통 1), 분할 앞에 적은 선인지
  const cutOf = (sym, x, d) => { const f = typeof window.splCut === "function" && x && d ? window.splCut(sym, x, d) : 1; return f > 0 ? f : 1; }, oldLine = (sym, x) => typeof window.splOld === "function" && window.splOld(sym, x);
  // 그 종목의 "저장 일봉 뒤 지금까지"(plNow). 기준: 선의 가격(저장 일봉이 분할 앞 값이면 그 종가를 비율로 나눠 맞춘다)
  const nowG = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
  const whenText = g => { const k = new Date(g.at + 9 * 3600000), z = n => String(n).padStart(2, "0"); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + z(k.getUTCHours()) + ":" + z(k.getUTCMinutes()) + " 한국시간, " + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가" + (Date.now() - g.at <= PL_NOW_MS ? "" : ", 6시간 넘게 지남")); };
  const nowOf = (sym, x, last) => { const g = nowG(sym); if (!g || oldLine(sym, x) || typeof tradingDaysBetween !== "function") return null; try { return plNow(last ? { d: last.d, c: last.c / cutOf(sym, x, last.d) } : null, g, x.p, x.at, tradingDaysBetween); } catch (e) { return null; } };
  function paint(force) {
    const sym = symNow(), list = map[sym] || [], b = typeof books !== "undefined" ? books[sym] : null, rows = b && b.rows ? b.rows : [];
    const confirmed = rows.filter(r => !r.live), lastRow = confirmed[confirmed.length - 1] || null;
    const g0 = list.length ? nowG(sym) : null, cuts = list.map(x => cutOf(sym, x, lastRow && lastRow.d)), olds = list.map(x => oldLine(sym, x)), refText = P.ref > 0 ? P.refKind : lastRow ? md(lastRow.d) + " 종가" : "";
    const key = [sym, JSON.stringify([list, cuts, olds]), P.ref > 0 ? P.ref : lastRow ? lastRow.c : null, refText, show, saveOk, confirmed.length, lastRow && lastRow.d, g0 && g0.at, g0 && g0.price].join("|"); if (!force && key === P.painted) return; P.painted = key;
    ttext.textContent = "내 가격선" + (sym ? " · " + sym : "");
    tog.setAttribute("aria-pressed", String(show)); tog.hidden = !list.length;
    add.disabled = !sym || list.length >= PL_MAX; ip.disabled = add.disabled; iname.disabled = add.disabled;
    ul.textContent = ""; const NW = list.map(x => nowOf(sym, x, lastRow)), word = g0 ? plNowWord(g0.at, Date.now()) : ""; nowP.textContent = g0 ? plNowBasis(NW, whenText(g0), word) : "";
    list.forEach((x, i) => {
      const f = cuts[i], ref = P.ref > 0 ? P.ref : lastRow ? lastRow.c / f : null, li = el("li"), n = el("span", "pln", money(x.p)); if (x.t) n.appendChild(el("small", "", x.t)); if (olds[i]) n.appendChild(el("small", "", "분할 앞 가격")); li.appendChild(n);
      const d = plDist(x.p, ref), l1 = el("span", "pld");
      if (d == null) l1.textContent = "기준가가 없어 거리를 계산하지 못했습니다.";
      else { l1.appendChild(document.createTextNode(refText + " " + money(ref) + "보다 ")); l1.appendChild(el("b", d < 0 ? "down" : d > 0 ? "up" : "", pct(d))); l1.appendChild(document.createTextNode(d > 0 ? " 위" : d < 0 ? " 아래" : " (같음)")); }
      li.appendChild(l1);
      const t = plLastTouch(rows, x.p * f), l2 = el("span", "pld");
      if (!t) l2.textContent = "저장 일봉이 없어 지난 기록을 볼 수 없습니다.";
      else if (t.day) l2.textContent = "저장 일봉에서 마지막으로 이 가격을 지난 날: " + t.day + (t.ago === 0 ? " (마지막 거래일)" : " (" + t.ago + "거래일 전)");
      else l2.textContent = "저장 기간(" + t.from + " ~ " + t.to + ")에 한 번도 닿지 않음 — 그 기간 " + (t.side === "above" ? "최고가 " + money(t.hi / f) + "보다 위" : "최저가 " + money(t.lo / f) + "보다 아래");
      li.appendChild(l2);
      const W = NW[i], S = plSince(rows, x.p * f, x.at), s3 = W && !W.unsure && S && !S.n ? "" : olds[i] ? "주식 분할 앞에 적은 가격이라, 바로잡은 뒤에 '적은 뒤 닿았나'를 셉니다." : plSinceText(S); if (s3) li.appendChild(el("span", "pld plsince" + (!olds[i] && S.hits ? " plhit" : ""), s3));
      const s4 = plNowText(W, word); if (s4) li.appendChild(el("span", "pld plnow" + (W.hits && W.hits.length ? " plhit" : ""), s4));
      const del = el("button", "wbtn danger", "지우기"); del.type = "button"; del.dataset.pldel = String(x.p); del.setAttribute("aria-label", money(x.p) + (x.t ? " " + x.t : "") + " 선 지우기"); li.appendChild(del);
      ul.appendChild(li);
    });
    foot.textContent = (list.length ? "" : "평단가처럼 눈여겨보는 가격을 적으면 위 실시간 차트에 청록 점선으로 그어집니다(차트 범위 밖이면 차트 오른쪽 위·아래에 ▲▼ 표시). ")
      + "종목마다 " + PL_MAX + "개까지, 이 기기(브라우저)에만 저장됩니다. 거리 = 선 ÷ 기준가 − 1. 기준가는 차트가 받은 지금 가격(없으면 저장된 마지막 종가)이고, '지난 날'은 저장 일봉(분할 조정, 확정분)의 장중 고가·저가로 봅니다. '적은 뒤 닿음'은 적은 날 다음 거래일부터 세고, 밤사이 건너뛴 가격도 닿은 것으로 셉니다. '저장 일봉 뒤 지금까지'는 저절로 받는 지금 가격과 마지막 두 거래일의 고가·저가로 보며(장중에는 확정 전 값), 값을 받았을 때만 나옵니다. 적어 둔 가격을 보여 줄 뿐 매수·매도 신호가 아닙니다."
      + (saveOk ? "" : " ⚑ 이 기기에서 저장을 쓸 수 없어 페이지를 다시 열면 사라집니다.");
  }
  function redraw() { if (typeof window.rtRedraw === "function") window.rtRedraw(); }
  form.addEventListener("submit", e => {
    e.preventDefault(); const sym = symNow(); if (!sym) return;
    const r = plAdd(map, sym, ip.value, iname.value, Date.now());
    if (!r.ok) { msg.textContent = r.why === "bad" ? "가격을 숫자로 적어 주세요(예: 120.50)." : r.why === "dup" ? "같은 가격의 선이 이미 있습니다." : "종목마다 " + PL_MAX + "개까지 넣을 수 있습니다. 하나를 지운 뒤 넣어 주세요."; return; }
    map = r.map; write(map); msg.textContent = ""; ip.value = ""; iname.value = ""; show = true; try { localStorage.setItem(showKey, "1"); } catch (x) {}
    paint(true); redraw();
  });
  box.addEventListener("click", e => {
    const d = e.target.closest("[data-pldel]"); if (d) { map = plDel(map, symNow(), +d.dataset.pldel); write(map); msg.textContent = ""; paint(true); redraw(); return; }
    if (e.target.closest("#plShow")) { show = !show; try { localStorage.setItem(showKey, show ? "1" : "0"); } catch (x) {} paint(true); redraw(); }
  });

  // intraday.js 의 draw() 가 부른다: 가격 눈금(y)·보이는 범위(lo~hi)를 받아 선을 긋는다
  window.plDraw = function (g, c) {
    const sym = c.sym || symNow(), list = map[sym] || [];
    const ref = c.livePx > 0 ? c.livePx : c.lastPx > 0 ? c.lastPx : null;
    if (sym === symNow() && ref) { const kind = c.livePx > 0 ? "지금 가격" : "차트 마지막 봉"; if (P.ref !== ref || P.refKind !== kind) { P.ref = ref; P.refKind = kind; setTimeout(() => paint(false), 0); } }
    if (!show || !list.length) return;
    const above = [], below = [];
    const tz = window.tszK || 1; g.save(); g.font = 11 * tz + "px system-ui, sans-serif"; g.textBaseline = "middle";
    list.forEach(x => { const side = plSide(x.p, c.lo, c.hi), label = (x.t ? x.t + " " : "") + (x.p >= 1000 ? x.p.toFixed(0) : x.p.toFixed(2)); if (side === "above") above.push(label); else if (side === "below") below.push(label); });
    // 낮은 가격부터 자리를 잡는다: 이름표는 선 위쪽에 놓이므로, 가까운 선끼리 밀려도 높은 가격이 위에 남는다
    const shown = list.filter(x => { const k = plSide(x.p, c.lo, c.hi); return k !== "above" && k !== "below"; }).sort((a, b) => a.p - b.p);
    shown.forEach(x => { const yv = Math.round(c.y(x.p)) + 0.5; g.strokeStyle = PL_COLOR; g.lineWidth = 1.3; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, yv); g.lineTo(c.plotW, yv); g.stroke(); g.setLineDash([]); });   // 선을 모두 그은 뒤 이름표를 얹는다(선이 글자를 지나지 않게)
    shown.forEach(x => {
      const label = (x.t ? x.t + " " : "") + (x.p >= 1000 ? x.p.toFixed(0) : x.p.toFixed(2)), yv = Math.round(c.y(x.p)) + 0.5;
      const tw = g.measureText(label).width + 8, tx0 = Math.max(2, c.plotW - tw - 4), ty0 = yv - 10 * tz < c.padT ? yv + 10 * tz : yv - 10 * tz, S = c.put ? c.put(tx0, ty0, tw, 16 * tz) : { x: tx0, y: ty0 };
      g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(S.x, S.y - 8 * tz, tw, 16 * tz); g.fillStyle = PL_COLOR; g.textAlign = "left"; g.fillText(label, S.x + 4, S.y);
    });
    const edge = (labels, up) => labels.forEach((t, i) => { const s = (up ? "\u25B2 " : "\u25BC ") + t, tw = g.measureText(s).width + 8, tx0 = Math.max(2, c.plotW - tw - 4), ty0 = up ? c.padT + (8 + i * 17) * tz : c.padT + c.plotH - (8 + i * 17) * tz, S = c.put ? c.put(tx0, ty0, tw, 16 * tz) : { x: tx0, y: ty0 }, tx = S.x, ty = S.y;
      g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(tx, ty - 8 * tz, tw, 16 * tz); g.strokeStyle = PL_COLOR; g.lineWidth = 1; g.strokeRect(tx + 0.5, ty - 8 * tz + 0.5, tw - 1, 16 * tz - 1); g.fillStyle = PL_COLOR; g.textAlign = "left"; g.fillText(s, tx + 4, ty); });
    edge(above, true); edge(below.reverse(), false);
    g.restore();
  };
  // 종목이 바뀌면 다시 그린다(app.js 의 render 를 감쌈 — glance.js 와 같은 방식)
  let lastSym = "";
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); try { if (symNow() !== lastSym) { lastSym = symNow(); P.ref = null; P.refKind = ""; } paint(false); } catch (e) {} return v; }; }
  document.addEventListener("books-ready", () => { try { paint(true); } catch (e) {} });
  addEventListener("storage", e => { if (e.key === PL_KEY) { map = read(); paint(true); redraw(); } });
  try { paint(true); } catch (e) {}

  // ── 관심종목 탭 줄: "내 가격선 N개 · 가장 가까운 선까지 ±%" 한 줄 (2026-12-20 02:51 개발 작업, 02:32 회차 남은 일 ②) ──
  // 기준가 = watchnow.js 가 받은 지금 가격(15분 늦은 체결가·참고 호가) → 없으면 저장된 마지막 확정 종가. 커넥터를 새로 부르지 않는다.
  // watch.js 가 줄을 다시 만들 때(renderWatch) 바로, 그리고 관심종목 탭을 보는 동안 3초마다 글자가 바뀌었을 때만 고친다.
  const wst = document.createElement("style");
  wst.textContent = ".wpl{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;padding:8px 14px;border-top:1px dashed var(--line);font-size:12.5px;color:var(--soft)}"
    + ".wpl[hidden]{display:none}.wpl .wplk{font-size:11px;font-weight:600;color:var(--bg);background:" + PL_COLOR + ";border-radius:999px;padding:1px 8px;align-self:center}"
    + ".wpl b{font-weight:600;color:var(--ink)}.wpl .up{color:var(--up)}.wpl .down{color:var(--down)}.wpl .wplw{flex-basis:100%;font-size:11.5px;color:var(--muted)}.wpl .wplhit{font-size:12.5px;color:var(--ink)}";
  document.head.appendChild(wst);
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p2 = n => String(n).padStart(2, "0"); return p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()); };
  // 그 종목의 기준가와 설명 글자
  function watchRef(sym) {
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { g = null; }
    if (g && g.price > 0 && g.at && typeof wnOld === "function" && wnOld(g.at, Date.now())) return { ref: g.price, text: "마지막 체결가 " + wnDay(g.at) + " 한국시간(그 뒤 거래 없음)" };   // 주말 · 휴장(watchnow.js wnOld, 2026-12-26)
    if (g && g.price > 0 && g.at) return { ref: g.price, text: "지금 가격 " + kst(g.at) + " 한국시간(" + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ")" };
    const b = typeof books !== "undefined" ? books[sym] : null, rs = b && b.rows ? b.rows.filter(r => !r.live) : [], last = rs[rs.length - 1];
    const x = (map[sym] || []).find(y => !oldLine(sym, y)); return last && last.c > 0 ? { ref: last.c / cutOf(sym, x, last.d), text: md(last.d) + " 종가" } : null;
  }
  // 최근 PL_SINCE_DAYS 거래일 안에, 적은 뒤 닿은 선들(가격 높은 순) → [{ p, t, day(마지막으로 닿은 날), dir, side }]. 분할 앞 가격은 뺀다. watchsum.js 도 쓴다
  window.watchPlSince = sym => {
    const list = map[sym] || [], rs = typeof books !== "undefined" && books[sym] && books[sym].rows ? books[sym].rows.filter(r => !r.live) : [], last = rs[rs.length - 1]; if (!list.length || !last) return [];
    return list.filter(x => !oldLine(sym, x)).map(x => { const S = plSince(rs, x.p * cutOf(sym, x, last.d), x.at); return S && S.last && S.last.ago < PL_SINCE_DAYS ? { p: x.p, t: x.t, day: S.last.day, dir: S.last.dir, side: S.side } : null; }).filter(Boolean);
  };
  // 저장 일봉에 아직 없는 날이나 지금 가격으로 닿은 선들(가격 높은 순) → [{ p, t, day, now(지금 가격으로 지났으면 "지금 가격"|"마지막 체결가"), dir, side }]. 마지막으로 닿은 것만. watchsum.js 도 쓴다
  const lastRowOf = sym => { const rs = typeof books !== "undefined" && books[sym] && books[sym].rows ? books[sym].rows.filter(r => !r.live) : []; return rs[rs.length - 1] || null; };
  window.watchPlNow = sym => { const last = lastRowOf(sym); return (map[sym] || []).map(x => { const N = nowOf(sym, x, last), h = N && N.hits && N.hits[N.hits.length - 1]; return h ? { p: x.p, t: x.t, day: h.day, now: h.how === "now" ? plNowWord(N.at, Date.now()) : "", dir: h.dir, side: N.side } : null; }).filter(Boolean); };
  // 적은 날 뒤의 확정 일봉이 아직 없거나, 적은 시각이 없거나, 분할 앞 가격이라 "닿았는지 모르는" 선의 수
  window.watchPlUnknown = sym => { const list = map[sym] || [], rs = typeof books !== "undefined" && books[sym] && books[sym].rows ? books[sym].rows : []; return list.filter(x => { const S = oldLine(sym, x) ? null : plSince(rs, x.p, x.at); return !S || !S.n; }).filter(x => { const N = nowOf(sym, x, lastRowOf(sym)); return !(N && N.hits && N.hits.length); }).length; };   // 저장 일봉은 없어도 지금 가격까지의 값으로 닿은 것이 확인된 선은 "모름"이 아니다
  function paintWatchLines() {
    const ul = document.getElementById("watchList"); if (!ul) return;
    ul.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, li = cell.parentNode, list = map[sym] || [];
      let row = li.querySelector('.wpl[data-pl="' + sym + '"]');
      if (!list.length) { if (row) row.hidden = true; return; }
      const R = watchRef(sym), N = R ? plNearest(list, R.ref) : null;
      const old = list.filter(x => oldLine(sym, x)).length, key = JSON.stringify([list, R, old, window.watchPlSince(sym), window.watchPlNow(sym)]); if (row && row.dataset.k === key && !row.hidden) return;
      if (!row) { row = el("div", "wpl"); row.dataset.pl = sym; li.insertBefore(row, cell.nextSibling); }
      row.dataset.k = key; row.hidden = false; row.textContent = "";
      row.appendChild(el("span", "wplk", "내 가격선 " + list.length + "개"));
      if (!N) { row.appendChild(el("span", "", "기준가가 없어 거리를 계산하지 못했습니다.")); return; }
      const s1 = el("span"); s1.appendChild(document.createTextNode("가장 가까운 " + (N.t ? N.t + " " : "") + money(N.p) + "까지 "));
      s1.appendChild(el("b", N.dist < 0 ? "down" : N.dist > 0 ? "up" : "", N.dist === 0 ? "0.00%" : pct(N.dist)));
      s1.appendChild(document.createTextNode(N.dist > 0 ? " (위)" : N.dist < 0 ? " (아래)" : " (같음)")); row.appendChild(s1);
      if (N.n > 1) row.appendChild(el("span", "", "위 " + N.above + "개 · 아래 " + N.below + "개"));
      const hit = window.watchPlSince(sym);
      if (hit.length) row.appendChild(el("span", "wplw wplhit", "적은 뒤 닿은 선: " + hit.map(x => (x.t ? x.t + " " : "") + money(x.p) + " " + md(x.day) + (x.dir === "up" ? " ↑" : x.dir === "down" ? " ↓" : "")).join(" · ")));
      const hitN = window.watchPlNow(sym);
      if (hitN.length) row.appendChild(el("span", "wplw wplhit", "저장 일봉 뒤 닿은 선: " + hitN.map(x => (x.t ? x.t + " " : "") + money(x.p) + " " + (x.now || md(x.day)) + (x.dir === "up" ? " ↑" : x.dir === "down" ? " ↓" : "")).join(" · ")));
      if (old) row.appendChild(el("span", "wplw", "선 " + old + "개는 주식 분할 앞에 적은 가격이라 거리가 맞지 않습니다. 차트 탭 '내 가격선'에서 단추로 바로잡을 수 있습니다."));
      row.appendChild(el("span", "wplw", "기준: " + R.text + " " + money(R.ref) + " · 선은 차트 탭 '내 가격선'에서 고침(이 기기에만 저장)"));
    });
  }
  window.paintWatchLines = paintWatchLines;
  // 관심종목 "내 가격선 가까운 순" 정렬(watch.js, 2026-12-20 03:12 개발 작업)이 쓰는 거리: 가장 가까운 선까지 %(부호 있음). 선·기준가가 없으면 null
  window.watchPlDist = sym => { const list = map[sym] || []; if (!list.length) return null; const R = watchRef(sym), N = R ? plNearest(list, R.ref) : null; return N ? N.dist : null; };
  const plSortTick = () => { try { if (typeof watchPlSortTick === "function") watchPlSortTick(); } catch (e) {} };
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); try { paintWatchLines(); } catch (e) {} return v; }; }
  // watch.js 가 다른 경로(이벤트에 묶어 둔 원래 renderWatch)로 줄을 새로 만들어도 바로 붙도록: 목록(ul)의 바로 아래 자식이 바뀔 때만 다시 칠한다(줄 안에 넣는 칸은 감시 대상 아님 → 되풀이 없음)
  const wul = document.getElementById("watchList");
  if (wul && typeof MutationObserver !== "undefined") new MutationObserver(() => { try { paintWatchLines(); } catch (e) {} }).observe(wul, { childList: true });
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") { plSortTick(); paintWatchLines(); } else if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "chart") paint(false); } catch (e) {} }, 3000);
  addEventListener("storage", e => { if (e.key === PL_KEY) { plSortTick(); try { paintWatchLines(); } catch (x) {} } });
  try { paintWatchLines(); } catch (e) {}
})();
