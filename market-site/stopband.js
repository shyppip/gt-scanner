// stopband.js — 차트 탭 실시간 차트의 "멈췄던 가격대" 띠 (2026-12-25 17:50 개발 작업).
// "여러 번 멈췄던 가격대" 칸(stopzone.js)이 찾은 가격대 가운데 지금 가격의 바로 아래 · 바로 위(또는 지금 가격이 든) 것만 실시간 차트에 옅은 띠로 그리고, 거리를 글로 적는다.
// 가격대를 찾는 셈은 stopzone.js 의 stzNow · stzNear 를 그대로 부른다 → 그 함수들을 바꾸면 이 띠도 함께 바뀐다. 여기서 새로 하는 것은 견주는 가격을 저장 종가 대신 지금 가격으로 바꾸는 것뿐이다.
// 처음에는 꺼져 있다: 그 칸의 검증에서 가격대 가까이의 날 뒤가 달랐다고 말할 수 없었으므로 차트에 먼저 그어 두지 않는다. 띠 때문에 차트의 위아래 범위를 넓히지도 않는다.
// 지난 가격을 옮겨 보일 뿐 — 목표주가 · 손절선 · 예측 · 매수·매도 신호를 만들지 않는다. 커넥터를 부르지 않고 글자는 textContent 로만 넣는다. 저장: "chart-stopband"("1" = 켬).
// intraday.js 의 draw() 가 봉보다 먼저 stbBand, 다른 이름표를 다 놓은 뒤 stbTag 를 부른다. evtmarks.js 바로 뒤에 불러온다. stbPick · stbFrom · stbLate 는 node 로 테스트할 수 있다(stzNear 가 전역에 있어야 한다).
const STB_KEY = "chart-stopband", STB_JUMP = 40, STB_OLD = 4;
// T = stzNow 결과, px = 견줄 가격 → {list: [{z, k: "dn" 아래 | "at" 안 | "up" 위, edge 가까운 가장자리, far %, x 하루 폭의 몇 배}] 위에서부터, far 종가와 벌어진 %, bad 너무 벌어져 쓰지 않음}
function stbPick(T, px) {
  if (!T || !(px > 0)) return null; const c = T.R[T.R.length - 1].c, gap = (px / c - 1) * 100; if (Math.abs(gap) > STB_JUMP) return { list: [], gap, bad: true };
  const N = stzNear(T.Z, px, T.atr), one = (z, k, e) => ({ z, k, edge: e, far: e == null ? 0 : (e / px - 1) * 100, x: e == null ? 0 : Math.abs(e - px) / T.atr });
  return { list: [N.up && one(N.up, "up", N.up.lo), N.at && one(N.at, "at", null), N.dn && one(N.dn, "dn", N.dn.hi)].filter(Boolean), gap, bad: false };
}
// 가격대를 찾은 기간(지난 252거래일)의 첫날이 보이는 봉 가운데 몇 번째인지. days = 봉마다의 날짜. 모두 그 앞이면 -1
function stbFrom(days, d0) { return days.findIndex(d => d >= d0); }
// 저장 종가 날짜가 오늘보다 며칠 앞서나(달력 날짜)
function stbLate(d, today) { const n = Math.round((Date.parse(today + "T00:00:00Z") - Date.parse(d + "T00:00:00Z")) / 86400000); return isFinite(n) ? n : 0; }
if (typeof module !== "undefined") module.exports = { STB_KEY, STB_JUMP, stbPick, stbFrom, stbLate };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const rt = document.getElementById("rtBox"); if (!rt) return;
  const COLOR = "#A9B8D0", NAME = { up: "위", at: "안", dn: "아래" };
  let show = false, info = null, painted = "", memo = { k: "", v: null };
  const readShow = () => { try { show = localStorage.getItem(STB_KEY) === "1"; } catch (e) { /* 기억만 못 함 */ } }; readShow();
  const symNow = () => (typeof state !== "undefined" && state.sym) || "", ymd = d => d.slice(2).replace(/-/g, "/");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), span = z => (z.hi - z.lo < 0.005 ? usd(z.lo) : usd(z.lo) + " ~ " + usd(z.hi)), pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; };
  const rowsOf = sym => { const b = typeof books !== "undefined" ? books[sym] : null; return b && b.rows ? b.rows : null; };
  function zones(sym) {
    const rows = rowsOf(sym); if (!rows || typeof stzNow !== "function" || typeof atrOf !== "function") return null; const R = stzRows(rows), L = R[R.length - 1], k = [sym, R.length, L && L.d, L && L.c].join("|");
    if (memo.k !== k) memo = { k, v: stzNow(rows) }; return memo.v;
  }
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style"), B = "#stbBox";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}" + B + "[hidden]{display:none}"
    + B + " .sbh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}" + B + " .sbh b{font-size:14px;font-weight:600}" + B + " .sbh i{display:inline-block;width:14px;height:8px;background:" + COLOR + ";opacity:.5;margin-right:6px}" + B + " .sbh .tog{min-height:36px}" + B + " .sbh .tog[aria-pressed=\"true\"]{color:var(--ink);border-color:var(--soft)}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .sbw{color:var(--ma5)}" + B + " p.sbf{font-size:12px;color:var(--muted)}"
    + B + " ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}" + B + " li{background:var(--bg);border-radius:10px;padding:8px 10px;display:grid;grid-template-columns:3em minmax(0,1fr) auto;gap:2px 8px;align-items:baseline;font-size:13.5px}" + B + " li small{grid-column:2 / 4;font-size:12px;color:var(--soft)}";
  document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "stbBox"; box.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "실시간 차트에 멈췄던 가격대 띠"); rt.insertBefore(box, document.getElementById("rtStatsCap"));

  function paint() {
    const sym = symNow(), T = sym ? zones(sym) : null, I = info && info.sym === sym ? info : null, L = T ? T.R[T.R.length - 1] : null, px = I ? I.px : L ? L.c : 0, today = typeof rtEtStr === "function" ? rtEtStr(Date.now()).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const key = JSON.stringify([sym, L && [L.d, L.c, T.R.length], I, show, today]); if (key === painted) return; painted = key;
    box.textContent = ""; box.hidden = !T || !T.Z.length; if (box.hidden) return;
    const h = el(box, "div", "sbh"), b = el(h, "b"); el(b, "i").setAttribute("aria-hidden", "true"); b.appendChild(document.createTextNode("멈췄던 가격대 · " + sym));
    const t = el(h, "button", "tog", "차트에 보이기"); t.type = "button"; t.id = "stbShow"; t.setAttribute("aria-pressed", String(show));
    const P = stbPick(T, px), late = stbLate(L.d, today);
    if (P.bad) { el(box, "p", "sbw", "지금 가격 " + usd(px) + "이 저장된 " + ymd(L.d) + " 종가 " + usd(L.c) + "와 " + STB_JUMP + "% 넘게 벌어져 있어(주식 분할일 수 있음) 견주지 않습니다."); return; }
    el(box, "p", "", (I ? (I.live ? "지금 가격 " : "차트 마지막 봉 ") : ymd(L.d) + " 종가 ") + usd(px) + "에서 가장 가까운 곳");
    const ul = el(box, "ul"); P.list.forEach(x => { const li = el(ul, "li"); el(li, "span", "", NAME[x.k]); el(li, "span", "num", span(x.z)); el(li, "span", "num", x.k === "at" ? "안에 있음" : pct(x.far));
      el(li, "small", "", x.z.n + "번 멈춤 · 마지막 " + ymd(T.R[x.z.last].d) + (x.k === "at" ? "" : " · 하루 폭의 " + x.x.toFixed(1) + "배") + (show && I && (x.z.lo > I.hi || x.z.hi < I.lo) ? " · 지금 차트 범위 밖이라 그려지지 않음" : "")); });
    if (!P.list.some(x => x.k === "up")) el(box, "p", "", "이 가격 위에는 지난 1년에 두 번 이상 멈춘 곳이 없습니다."); if (!P.list.some(x => x.k === "dn")) el(box, "p", "", "이 가격 아래에는 지난 1년에 두 번 이상 멈춘 곳이 없습니다.");
    if (show && !I) el(box, "p", "", "차트를 받으면 옅은 띠로 그려집니다.");
    if (late > STB_OLD) el(box, "p", "sbw", "가격대는 저장된 " + ymd(L.d) + " 종가까지로 찾은 것입니다(" + late + "일 전). 그 뒤에 새로 멈춘 곳은 들어 있지 않습니다.");
    el(box, "p", "sbf", "지난 1년에 두 번 이상 꺾이거나 돌아선 가격을 옮겨 보일 뿐, 거기서 또 멈춘다는 뜻이 아닙니다. 그 뒤가 실제로 달랐는지는 바로가기 \"멈춘 가격\" 칸에 있습니다. " + (late > STB_OLD ? "" : "저장된 확정 일봉 " + ymd(L.d) + " 종가까지 기준. ") + "매수·매도 신호가 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } };
  // c = {sym, y(값), lo, hi, plotW, padT, plotH, livePx, lastPx, days 보이는 봉의 날짜, bw 봉 폭}. 봉보다 먼저 불러 봉 뒤에 깔린다
  let drawn = [];
  window.stbBand = function (g, c) {
    drawn = []; const live = c.livePx > 0, px = live ? c.livePx : c.lastPx; info = px > 0 ? { sym: c.sym, px, live, lo: c.lo, hi: c.hi } : null; setTimeout(safe, 0); if (!show || !info) return;
    const T = zones(c.sym), P = T && stbPick(T, px); if (!P || P.bad) return;
    const i0 = stbFrom(c.days, T.R[Math.max(0, T.R.length - STZ_YEAR)].d); if (i0 < 0) return; const x0 = i0 * c.bw, top = c.padT, bot = c.padT + c.plotH;
    g.save(); g.fillStyle = COLOR;
    P.list.forEach(x => { if (x.z.lo > c.hi || x.z.hi < c.lo) return; const a = Math.max(top, c.y(x.z.hi)), b = Math.min(bot, c.y(x.z.lo)), t = Math.max(3, b - a), y = Math.min(bot - t, Math.max(top, (a + b) / 2 - t / 2)); g.globalAlpha = 0.26; g.fillRect(x0, y, c.plotW - x0, t); drawn.push({ x, y, t, x0 }); });
    g.restore();
  };
  window.stbTag = function (g, c) {
    if (!drawn.length) return; const tz = window.tszK || 1; g.save(); g.font = 11 * tz + "px system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    drawn.forEach(d => { const s = "멈춤 " + d.x.z.n + "번", w = g.measureText(s).width + 8, h = 16 * tz, S = c.put(Math.max(2, Math.min(d.x0 + 4, c.plotW - w - 4)), Math.min(c.padT + c.plotH - h / 2, Math.max(c.padT + h / 2, d.y + d.t / 2)), w, h); g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(S.x, S.y - h / 2, w, h); g.fillStyle = COLOR; g.fillText(s, S.x + 4, S.y); });
    g.restore();
  };
  box.addEventListener("click", e => { if (!e.target.closest("#stbShow")) return; show = !show; try { localStorage.setItem(STB_KEY, show ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } if (typeof window.rtRedraw === "function") window.rtRedraw(); safe(); const f = document.getElementById("stbShow"); if (f) f.focus({ preventScroll: true }); });
  addEventListener("storage", e => { if (e.key !== null && e.key !== STB_KEY) return; readShow(); if (typeof window.rtRedraw === "function") window.rtRedraw(); safe(); });   // 백업 되살리기
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); safe(); return v; }; }   // 종목이 바뀌면(evtmarks.js 와 같은 방식)
  document.addEventListener("books-ready", safe); safe();
})();
