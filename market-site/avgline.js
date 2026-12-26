// avgline.js — 차트 탭 실시간 차트의 "그날부터 평균 가격" 선 (2026-12-25 20:32 개발 작업). 흔히 앵커드 VWAP 이라 부르는 값을 실시간 차트에 굵은 선으로 그리고, 지금 가격에서의 거리를 글로 적는다.
// 셈은 avgfrom.js 의 avfStarts · avfSum 을 그대로 쓴다(window.avfGive). 시작 날도 그 칸과 같은 값("chart-avf")을 함께 쓴다 → 한쪽에서 바꾸면 다른 쪽도 바뀐다. 실시간 차트의 VWAP(하루 안, 분봉)과는 다른 선이다.
// 봉마다 그때까지 끝난 저장 일봉으로 셈한 값만 쓴다: 일봉 = 그날까지, 주봉 = 그 주까지, 분봉 = 그 앞날까지(그날 종가를 아직 모르므로). 저장 일봉보다 뒤의 봉은 마지막 값을 점선으로 이어 그리고 글로도 적는다.
// 처음에는 꺼져 있다(이 가격 가까이에 있던 날 뒤의 기록은 avgfrom.js 의 avfAfter 가 센다). 선 때문에 차트의 위아래 범위를 넓히지 않는다. 지지 · 저항 · 목표주가 · 예측 · 매수·매도 신호를 만들지 않는다.
// 커넥터를 부르지 않고 글자는 textContent 로만 넣는다. 저장: "chart-avgline"("1" = 켬). intraday.js 의 draw() 가 avlLine · avlTag, readout() 이 avlRead 를 부른다. stopband.js 바로 뒤에 불러온다. avlVals · avlGap 은 node 로 테스트할 수 있다.
const AVL_KEY = "chart-avgline", AVL_JUMP = 40, AVL_OLD = 4;
const avlPlus = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
// days = 봉마다의 날짜, R = 저장 일봉(오래된 것부터), X = avfSum 결과, mode "day" | "week" | "intra" → 봉마다 {v 값 또는 null, ext 저장 일봉보다 뒤인지}
function avlVals(days, R, X, mode) {
  if (!X || !R.length) return days.map(() => ({ v: null, ext: false })); const end = R[R.length - 1].d; let k = -1;
  return days.map(d => { const lim = mode === "week" ? avlPlus(d, 6) : d; while (k + 1 < R.length && (mode === "intra" ? R[k + 1].d < lim : R[k + 1].d <= lim)) k++; return { v: k >= X.i ? X.L[k - X.i] : null, ext: d > end }; });
}
// 지금 가격과의 거리 → {gap %, jump 저장 종가와 벌어진 %, bad 너무 벌어져 견주지 않음}
function avlGap(px, avg, c) { if (!(px > 0) || !(avg > 0) || !(c > 0)) return null; const jump = (px / c - 1) * 100; return { gap: (px / avg - 1) * 100, jump, bad: Math.abs(jump) > AVL_JUMP }; }
if (typeof module !== "undefined") module.exports = { AVL_KEY, AVL_JUMP, avlPlus, avlVals, avlGap };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const rt = document.getElementById("rtBox"); if (!rt) return;
  const COLOR = "#C9E65A", B = "#avlBox"; let show = false, info = null, painted = "", drawn = null;
  const readShow = () => { try { show = localStorage.getItem(AVL_KEY) === "1"; } catch (e) { /* 기억만 못 함 */ } }; readShow();
  const symNow = () => (typeof state !== "undefined" && state.sym) || "", ymd = d => d.slice(2).replace(/-/g, "/");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const give = sym => (sym && typeof window.avfGive === "function" ? window.avfGive(sym) : null);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style");
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--line);padding-top:10px}" + B + "[hidden]{display:none}"
    + B + " .alh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}" + B + " .alh b{font-size:14px;font-weight:600}" + B + " .alh i{display:inline-block;width:14px;height:3px;background:" + COLOR + ";margin-right:6px;vertical-align:middle}" + B + " .alh .tog{min-height:36px}" + B + " .alh .tog[aria-pressed=\"true\"]{color:var(--ink);border-color:var(--soft)}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p.alb{color:var(--ink);font-size:14px}" + B + " .alw{color:var(--ma5)}" + B + " p.alf{font-size:12px;color:var(--muted)}"
    + B + " label{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--soft)}" + B + " select{min-height:40px;min-width:0;flex:1;font:inherit;font-size:16px;padding:4px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}";
  document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "avlBox"; box.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "실시간 차트에 그날부터 평균 가격 선"); rt.insertBefore(box, document.getElementById("rtStatsCap"));

  function paint() {
    const sym = symNow(), G = give(sym), I = info && info.sym === sym ? info : null, L = G && G.R.length ? G.R[G.R.length - 1] : null, X = G && G.X, today = typeof rtEtStr === "function" ? rtEtStr(Date.now()).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const key = JSON.stringify([sym, L && [L.d, L.c], G && [G.kind, G.why, G.late], X && [X.d, X.avg], I, show, today]); if (key === painted) return; painted = key;
    const had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.id : "";
    box.textContent = ""; box.hidden = !L; if (box.hidden) return;
    const h = el(box, "div", "alh"), b = el(h, "b"); el(b, "i").setAttribute("aria-hidden", "true"); b.appendChild(document.createTextNode("그날부터 평균 가격 · " + sym));
    const t = el(h, "button", "tog", "차트에 보이기"); t.type = "button"; t.id = "avlShow"; t.setAttribute("aria-pressed", String(show));
    const lb = el(box, "label", "", "시작한 날"), s = el(lb, "select"); s.id = "avlKind"; AVF_KINDS.forEach(([k, n]) => { const o = el(s, "option", "", k === "day" && G.day ? "고른 날 " + ymd(G.day) : n); o.value = k; }); s.value = G.kind;
    if (!X) el(box, "p", "", G.kind === "day" && !G.day ? "날짜는 바로가기 \"그날부터\" 칸에서 고릅니다. 고르면 이 선도 함께 바뀝니다." : G.why + ". 다른 시작 날을 골라 보세요.");
    else {
      const px = I ? I.px : L.c, P = avlGap(px, X.avg, L.c), g = Math.abs(P.gap).toFixed(1);
      if (P.bad) el(box, "p", "alw", "지금 가격 " + usd(px) + "이 저장된 " + ymd(L.d) + " 종가 " + usd(L.c) + "와 " + AVL_JUMP + "% 넘게 벌어져 있어(주식 분할일 수 있음) 견주지 않고 선도 그리지 않습니다.");
      else {
        el(box, "p", "alb", ymd(X.d) + "부터 거래된 평균 가격 " + usd(X.avg) + " · " + (I ? (I.live ? "지금 가격 " : "차트 마지막 봉 ") : ymd(L.d) + " 종가 ") + usd(px) + "는 " + (g === "0.0" ? "거의 같습니다." : "그보다 " + g + "% " + (P.gap > 0 ? "높습니다." : "낮습니다.")));
        if (show && !I) el(box, "p", "", "차트를 받으면 선으로 그려집니다.");
        if (show && I && I.out) el(box, "p", "", I.out === "none" ? "지금 보이는 봉은 모두 시작한 날 앞이라 선이 없습니다." : "이 선은 지금 차트의 가격 범위 밖이라 보이지 않습니다. 더 긴 기간을 고르면 보일 수 있습니다.");
      }
      if (G.late) el(box, "p", "alw", ymd(G.late) + " 에 나온 새 발표는 저장 일봉에 아직 반영되지 않아, 그 앞 발표부터 셌습니다.");
      const n = Math.round((Date.parse(today) - Date.parse(L.d)) / 86400000);
      if (n > AVL_OLD) el(box, "p", "alw", "저장된 " + ymd(L.d) + " 종가까지로 셈한 값입니다(" + n + "일 전). 그 뒤의 거래는 들어 있지 않아 차트에서는 점선으로 이어 그립니다.");
    }
    el(box, "p", "alf", "차트의 VWAP 선은 하루 안의 평균이고, 이 선은 고른 날부터 여러 날을 이은 평균입니다. 일봉으로 셈한 어림이며, 분봉 차트에서는 그 앞날까지의 값을 보입니다. 들고 있는 사람들의 평균 단가가 아니고, 이 가격 가까이에 있던 날 뒤가 실제로 달랐는지는 아래 \"그날부터 거래된 평균 가격\" 칸에서 지난 기록으로 볼 수 있습니다. 매수·매도 신호가 아닙니다.");
    if (had) { const f = document.getElementById(had); if (f) f.focus({ preventScroll: true }); }
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } };
  const redraw = () => { if (typeof window.rtRedraw === "function") window.rtRedraw(); };
  // c = {sym, days, mode, x(봉), y(값), lo, hi, plotW, padT, plotH, livePx, lastPx}
  window.avlLine = function (g, c) {
    drawn = null; const live = c.livePx > 0, px = live ? c.livePx : c.lastPx; info = px > 0 ? { sym: c.sym, px, live, out: "" } : null; setTimeout(safe, 0); if (!show || !info) return;
    const G = give(c.sym), X = G && G.X; if (!X) return; const P = avlGap(px, X.avg, G.R[G.R.length - 1].c); if (!P || P.bad) return;
    const V = avlVals(c.days, G.R, X, c.mode), has = V.filter(q => q.v != null); if (!has.length) { info.out = "none"; return; }
    if (!has.some(q => q.v > c.lo && q.v < c.hi)) info.out = "range";
    g.save(); g.beginPath(); g.rect(0, c.padT - 2, c.plotW, c.plotH + 4); g.clip(); g.strokeStyle = COLOR; g.lineWidth = 2.2; g.lineJoin = "round";
    [false, true].forEach(ext => { g.setLineDash(ext ? [3, 4] : []); g.beginPath(); let pen = false;
      V.forEach((q, i) => { if (q.v == null || q.ext !== ext) { pen = false; return; } if (!pen && ext && i && V[i - 1].v != null) { g.moveTo(c.x(i - 1), c.y(V[i - 1].v)); pen = true; } if (pen) g.lineTo(c.x(i), c.y(q.v)); else { g.moveTo(c.x(i), c.y(q.v)); pen = true; } }); g.stroke(); });
    if (has.length === 1) { const i = V.findIndex(q => q.v != null); g.fillStyle = COLOR; g.beginPath(); g.arc(c.x(i), c.y(V[i].v), 3, 0, 7); g.fill(); }
    g.restore(); drawn = { V, d: X.d, sym: c.sym };
  };
  // 이름표는 선이 범위 안에 있는 마지막 봉 근처에 둔다(다른 이름표와 겹치면 put 이 빈자리를 찾는다)
  window.avlTag = function (g, c) {
    if (!drawn) return; let i = -1; drawn.V.forEach((q, k) => { if (q.v != null && q.v > c.lo && q.v < c.hi) i = k; }); if (i < 0) return; const tz = window.tszK || 1;
    g.save(); g.setLineDash([]); g.font = 11 * tz + "px system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; const s = ymd(drawn.d) + "부터 평균", w = g.measureText(s).width + 8, h = 16 * tz, yv = c.y(drawn.V[i].v), up = yv - c.padT > h * 2;
    const S = c.put(Math.max(2, Math.min(c.x(i) - w, c.plotW - w - 4)), Math.min(c.padT + c.plotH - h / 2, Math.max(c.padT + h / 2, yv + (up ? -1 : 1) * (h / 2 + 4))), w, h); g.fillStyle = "rgba(14,26,43,.85)"; g.fillRect(S.x, S.y - h / 2, w, h); g.fillStyle = COLOR; g.fillText(s, S.x + 4, S.y); g.restore();
  };
  window.avlRead = i => { const q = show && drawn && drawn.sym === symNow() ? drawn.V[i] : null; return q && q.v != null ? " · " + ymd(drawn.d) + "부터 평균 " + q.v.toFixed(2) + (q.ext ? "(저장된 마지막 값)" : "") : ""; };
  window.avlFresh = () => { if (show) redraw(); safe(); };   // avgfrom.js 가 다시 그려질 때(시작 날 · 발표일이 바뀌면) 부른다
  box.addEventListener("click", e => { if (!e.target.closest("#avlShow")) return; show = !show; try { localStorage.setItem(AVL_KEY, show ? "1" : "0"); } catch (x) { /* 기억만 못 함 */ } redraw(); safe(); });
  box.addEventListener("change", e => { if (e.target.id === "avlKind" && typeof window.avfSet === "function") window.avfSet(e.target.value); });
  addEventListener("storage", e => { if (e.key !== null && e.key !== AVL_KEY) return; readShow(); redraw(); safe(); });   // 백업 되살리기
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); safe(); return v; }; }   // 종목이 바뀌면
  document.addEventListener("books-ready", safe); safe();
})();
