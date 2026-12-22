// pricelines.js — 차트 탭 실시간 차트의 "내 가격선" (2026-12-20 02:32 개발 작업).
// 종목마다 사용자가 직접 적은 가격(예: 내 평단가, 눈여겨보는 가격)을 실시간 차트 위에 청록 점선으로 긋고,
// 그 가격이 기준가(지금 가격 또는 저장된 마지막 종가)에서 몇 % 떨어져 있는지, 저장된 일봉에서 마지막으로 그 가격을 지난 날이 언제인지 보여 준다.
// 저장: 이 기기(브라우저) localStorage "my-price-lines-v1" = { 티커: [{ p: 가격, t: 이름, at: 넣은 시각(ms) }] }, 종목마다 5개까지.
// 커넥터를 새로 부르지 않는다. 숫자는 사용자가 적은 값과 저장 일봉·차트가 이미 받은 가격으로 나눗셈만 한다. 예측·신호·추천은 만들지 않는다(고정 규칙 1-6).
// 글자는 모두 textContent 로 넣는다. intraday.js 의 draw() 가 plDraw 를 부르고(가격 눈금을 넘겨 줌), 선을 바꾸면 window.rtRedraw 로 차트를 다시 그린다.
// 계산만 하는 plParse·plName·plClean·plAdd·plDel·plDist·plLastTouch·plSide 는 node 로 require 해서 테스트할 수 있다.
// intraday.js 다음에 불러온다(index.html 의 <script src="pricelines.js"> 한 줄).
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
    o[sym].forEach(x => { const p = x && plParse(x.p); if (p == null || seen.has(p)) return; seen.add(p); list.push({ p, t: plName(x.t), at: isFinite(x.at) ? +x.at : 0 }); });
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
if (typeof module !== "undefined") module.exports = { PL_KEY, PL_MAX, plParse, plName, plClean, plAdd, plDel, plDist, plLastTouch, plSide, plNearest };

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
    + ".pllist .up{color:var(--up)}.pllist .down{color:var(--down)}.pllist .wbtn{grid-column:2/3;grid-row:1/4;align-self:center}"
    + ".plmsg{margin:0;font-size:12.5px;color:var(--ma5)}.plmsg:empty{display:none}";
  document.head.appendChild(st);

  const box = el("div", "plbox"); box.id = "plBox"; box.setAttribute("aria-label", "내 가격선");
  const head = el("div", "plhead"), title = el("b"); title.appendChild(el("i")); const ttext = document.createTextNode("내 가격선"); title.appendChild(ttext); head.appendChild(title);
  const tog = el("button", "tog", "차트에 보이기"); tog.type = "button"; tog.id = "plShow"; head.appendChild(tog); box.appendChild(head);
  const form = el("form", "plform"); form.autocomplete = "off";
  const lp = el("label", "", "가격(달러)"), ip = el("input"); ip.id = "plPrice"; ip.type = "text"; ip.inputMode = "decimal"; ip.placeholder = "예: 120.50"; ip.maxLength = 14; lp.appendChild(ip); form.appendChild(lp);
  const ln = el("label", "", "이름(안 써도 됨)"), iname = el("input"); iname.id = "plName"; iname.type = "text"; iname.placeholder = "예: 평단가"; iname.maxLength = 24; ln.appendChild(iname); form.appendChild(ln);
  const add = el("button", "wbtn on", "추가"); add.type = "submit"; form.appendChild(add); box.appendChild(form);
  const msg = el("p", "plmsg"); msg.setAttribute("role", "status"); box.appendChild(msg);
  const ul = el("ul", "pllist"); box.appendChild(ul);
  const foot = el("p", "foot"); box.appendChild(foot);
  const before = document.getElementById("rtStatsCap"); rt.insertBefore(box, before || null);

  function paint(force) {
    const sym = symNow(), list = map[sym] || [], b = typeof books !== "undefined" ? books[sym] : null, rows = b && b.rows ? b.rows : [];
    const confirmed = rows.filter(r => !r.live), lastRow = confirmed[confirmed.length - 1] || null;
    const ref = P.ref > 0 ? P.ref : lastRow ? lastRow.c : null, refText = P.ref > 0 ? P.refKind : lastRow ? md(lastRow.d) + " 종가" : "";
    const key = [sym, JSON.stringify(list), ref, refText, show, saveOk, confirmed.length].join("|"); if (!force && key === P.painted) return; P.painted = key;
    ttext.textContent = "내 가격선" + (sym ? " · " + sym : "");
    tog.setAttribute("aria-pressed", String(show)); tog.hidden = !list.length;
    add.disabled = !sym || list.length >= PL_MAX; ip.disabled = add.disabled; iname.disabled = add.disabled;
    ul.textContent = "";
    list.forEach(x => {
      const li = el("li"), n = el("span", "pln", money(x.p)); if (x.t) n.appendChild(el("small", "", x.t)); li.appendChild(n);
      const d = plDist(x.p, ref), l1 = el("span", "pld");
      if (d == null) l1.textContent = "기준가가 없어 거리를 계산하지 못했습니다.";
      else { l1.appendChild(document.createTextNode(refText + " " + money(ref) + "보다 ")); l1.appendChild(el("b", d < 0 ? "down" : d > 0 ? "up" : "", pct(d))); l1.appendChild(document.createTextNode(d > 0 ? " 위" : d < 0 ? " 아래" : " (같음)")); }
      li.appendChild(l1);
      const t = plLastTouch(rows, x.p), l2 = el("span", "pld");
      if (!t) l2.textContent = "저장 일봉이 없어 지난 기록을 볼 수 없습니다.";
      else if (t.day) l2.textContent = "저장 일봉에서 마지막으로 이 가격을 지난 날: " + t.day + (t.ago === 0 ? " (마지막 거래일)" : " (" + t.ago + "거래일 전)");
      else l2.textContent = "저장 기간(" + t.from + " ~ " + t.to + ")에 한 번도 닿지 않음 — 그 기간 " + (t.side === "above" ? "최고가 " + money(t.hi) + "보다 위" : "최저가 " + money(t.lo) + "보다 아래");
      li.appendChild(l2);
      const del = el("button", "wbtn danger", "지우기"); del.type = "button"; del.dataset.pldel = String(x.p); del.setAttribute("aria-label", money(x.p) + (x.t ? " " + x.t : "") + " 선 지우기"); li.appendChild(del);
      ul.appendChild(li);
    });
    foot.textContent = (list.length ? "" : "평단가처럼 눈여겨보는 가격을 적으면 위 실시간 차트에 청록 점선으로 그어집니다(차트 범위 밖이면 차트 오른쪽 위·아래에 ▲▼ 표시). ")
      + "종목마다 " + PL_MAX + "개까지, 이 기기(브라우저)에만 저장됩니다. 거리 = 선 ÷ 기준가 − 1. 기준가는 차트가 받은 지금 가격(없으면 저장된 마지막 종가)이고, '지난 날'은 저장 일봉(분할 조정, 확정분)의 장중 고가·저가로 봅니다. 적어 둔 가격을 보여 줄 뿐 매수·매도 신호가 아닙니다."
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
    g.save(); g.font = "11px system-ui, sans-serif"; g.textBaseline = "middle";
    list.forEach(x => {
      const side = plSide(x.p, c.lo, c.hi), label = (x.t ? x.t + " " : "") + (x.p >= 1000 ? x.p.toFixed(0) : x.p.toFixed(2));
      if (side === "above") { above.push(label); return; } if (side === "below") { below.push(label); return; }
      const yv = Math.round(c.y(x.p)) + 0.5; g.strokeStyle = PL_COLOR; g.lineWidth = 1.3; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, yv); g.lineTo(c.plotW, yv); g.stroke(); g.setLineDash([]);
      const tw = g.measureText(label).width + 8, tx = Math.max(2, c.plotW - tw - 4), ty = yv - 10 < c.padT ? yv + 10 : yv - 10;
      g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(tx, ty - 8, tw, 16); g.fillStyle = PL_COLOR; g.textAlign = "left"; g.fillText(label, tx + 4, ty);
    });
    const edge = (labels, up) => labels.forEach((t, i) => { const s = (up ? "\u25B2 " : "\u25BC ") + t, tw = g.measureText(s).width + 8, tx = Math.max(2, c.plotW - tw - 4), ty = up ? c.padT + 8 + i * 17 : c.padT + c.plotH - 8 - i * 17;
      g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(tx, ty - 8, tw, 16); g.strokeStyle = PL_COLOR; g.lineWidth = 1; g.strokeRect(tx + 0.5, ty - 7.5, tw - 1, 15); g.fillStyle = PL_COLOR; g.textAlign = "left"; g.fillText(s, tx + 4, ty); });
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
    + ".wpl b{font-weight:600;color:var(--ink)}.wpl .up{color:var(--up)}.wpl .down{color:var(--down)}.wpl .wplw{flex-basis:100%;font-size:11.5px;color:var(--muted)}";
  document.head.appendChild(wst);
  const kst = ms => { const k = new Date(ms + 9 * 3600000), p2 = n => String(n).padStart(2, "0"); return p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()); };
  // 그 종목의 기준가와 설명 글자
  function watchRef(sym) {
    let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { g = null; }
    if (g && g.price > 0 && g.at) return { ref: g.price, text: "지금 가격 " + kst(g.at) + " 한국시간(" + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ")" };
    const b = typeof books !== "undefined" ? books[sym] : null, rs = b && b.rows ? b.rows.filter(r => !r.live) : [], last = rs[rs.length - 1];
    return last && last.c > 0 ? { ref: last.c, text: md(last.d) + " 종가" } : null;
  }
  function paintWatchLines() {
    const ul = document.getElementById("watchList"); if (!ul) return;
    ul.querySelectorAll(".wlive[data-wq]").forEach(cell => {
      const sym = cell.dataset.wq, li = cell.parentNode, list = map[sym] || [];
      let row = li.querySelector('.wpl[data-pl="' + sym + '"]');
      if (!list.length) { if (row) row.hidden = true; return; }
      const R = watchRef(sym), N = R ? plNearest(list, R.ref) : null;
      const key = JSON.stringify([list, R]); if (row && row.dataset.k === key && !row.hidden) return;
      if (!row) { row = el("div", "wpl"); row.dataset.pl = sym; li.insertBefore(row, cell.nextSibling); }
      row.dataset.k = key; row.hidden = false; row.textContent = "";
      row.appendChild(el("span", "wplk", "내 가격선 " + list.length + "개"));
      if (!N) { row.appendChild(el("span", "", "기준가가 없어 거리를 계산하지 못했습니다.")); return; }
      const s1 = el("span"); s1.appendChild(document.createTextNode("가장 가까운 " + (N.t ? N.t + " " : "") + money(N.p) + "까지 "));
      s1.appendChild(el("b", N.dist < 0 ? "down" : N.dist > 0 ? "up" : "", N.dist === 0 ? "0.00%" : pct(N.dist)));
      s1.appendChild(document.createTextNode(N.dist > 0 ? " (위)" : N.dist < 0 ? " (아래)" : " (같음)")); row.appendChild(s1);
      if (N.n > 1) row.appendChild(el("span", "", "위 " + N.above + "개 · 아래 " + N.below + "개"));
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
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "watch") { plSortTick(); paintWatchLines(); } } catch (e) {} }, 3000);
  addEventListener("storage", e => { if (e.key === PL_KEY) { plSortTick(); try { paintWatchLines(); } catch (x) {} } });
  try { paintWatchLines(); } catch (e) {}
})();
