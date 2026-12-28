// streak.js — 차트 탭 "연속 오른 날 · 내린 날" 칸 (2026-12-22 개발 작업).
// 저장된 확정 일봉 종가로 하루 등락(전일 종가 대비)을 오름·내림·보합으로 나누고, 같은 방향이 며칠 이어졌는지(연속) 센다.
// 보이는 것: 마지막 거래일 기준 지금 이어지는 연속(며칠, 그동안 누적 등락률), 고른 기간에 끝난 연속 중 이만큼 이상 이어진 횟수,
//           가장 길었던 연속 오름·내림, 연속 길이(1~6일 이상)별 횟수 막대.
// 지난 기록을 세기만 한다 — 다음 날 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// movesize.js(mvReturns)·dcaview.js 다음에 불러온다. stkRuns·stkWindow·stkStats 는 node 로 테스트할 수 있다.
const STK_SPANS = [["1년", 252], ["전체", 0]], STK_MIN = 60, STK_K = 6;   // 표시용 관습값(60거래일 미만이면 세지 않음, 막대는 6일 이상을 한 칸)
// rets = [{d, r(%)}](오래된 날이 앞, mvReturns 결과) → 연속 묶음 [{dir: 1|-1|0, n, from, to, cum(%)}]. 보합(r = 0)은 따로 한 묶음이 되어 연속을 끊는다
function stkRuns(rets) {
  const out = []; let cur = null;
  (Array.isArray(rets) ? rets : []).forEach(x => {
    if (!x || !isFinite(x.r)) return;
    const dir = x.r > 0 ? 1 : x.r < 0 ? -1 : 0;
    if (cur && cur.dir === dir) { cur.n++; cur.to = x.d; cur.g *= 1 + x.r / 100; }
    else { cur = { dir, n: 1, from: x.d, to: x.d, g: 1 + x.r / 100 }; out.push(cur); }
  });
  return out.map(o => ({ dir: o.dir, n: o.n, from: o.from, to: o.to, cum: (o.g - 1) * 100 }));
}
// 최근 n 개 등락(0 = 전부)만. 기간 첫 묶음은 앞이 잘렸을 수 있어 cut 으로 알린다
function stkWindow(rets, n) {
  const R = Array.isArray(rets) ? rets : [], W = n ? R.slice(-n) : R.slice();
  return { rets: W, cut: W.length < R.length };
}
// runs = stkRuns 결과. 마지막 묶음 = 지금 이어지는 연속(아직 끝나지 않음) → 셈에서 뺀다
function stkStats(runs) {
  if (!runs.length) return null;
  const now = runs[runs.length - 1], done = runs.slice(0, -1), side = d => done.filter(x => x.dir === d);
  const longest = d => side(d).concat(now.dir === d ? [now] : []).reduce((a, x) => (!a || x.n > a.n || (x.n === a.n && x.to > a.to) ? x : a), null);
  const bins = d => { const c = new Array(STK_K).fill(0); side(d).forEach(x => { c[Math.min(STK_K, x.n) - 1]++; }); return c; };
  const same = now.dir ? side(now.dir) : [], ge = same.filter(x => x.n >= now.n);
  return { now, up: bins(1), down: bins(-1), flat: side(0).reduce((s, x) => s + x.n, 0), nUp: side(1).length, nDown: side(-1).length,
    ge: ge.length, total: same.length, lastGe: ge.length ? ge[ge.length - 1] : null, longUp: longest(1), longDown: longest(-1),
    mean: d => { const L = side(d); return L.length ? L.reduce((s, x) => s + x.n, 0) / L.length : null; } };
}
if (typeof module !== "undefined") module.exports = { stkRuns, stkWindow, stkStats, STK_K };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252; try { const v = localStorage.getItem("chart-stk-n"); if (v != null && STK_SPANS.some(x => String(x[1]) === v)) span = +v; } catch (e) { /* 기본 1년 */ }
  const pct = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", ymd = d => d.slice(2).replace(/-/g, "/");
  const word = d => (d > 0 ? "오름" : d < 0 ? "내림" : "보합"), tone = d => (d > 0 ? "up" : d < 0 ? "down" : "");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartStk{align-items:stretch}#chartStk .wbtn{align-self:flex-start}#chartStk .seg{align-self:flex-start;background:var(--bg)}#chartStk .seg button{min-height:40px}#chartStk .stbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartStk .stb{display:flex;flex-direction:column;gap:6px;margin:4px 0}#chartStk .sth,#chartStk .str{display:grid;grid-template-columns:44px minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartStk .sth{font-size:12px;color:var(--muted)}#chartStk .stc{display:grid;grid-template-columns:minmax(0,1fr) 30px;gap:6px;align-items:center}#chartStk .stc .num{text-align:right}"
      + "#chartStk .stt{height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartStk .stt i{display:block;height:100%;border-radius:4px}#chartStk .stt i.up{background:var(--up)}#chartStk .stt i.down{background:var(--down)}"
      + "#chartStk .str.me{color:var(--ink);font-weight:600}#chartStk .str .stc.me .stt{outline:2px solid var(--ma20);outline-offset:1px}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartStk"; box.className = "cdd"; box.setAttribute("aria-label", "연속 오른 날 내린 날");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-stn]"); if (!b) return; span = +b.dataset.stn; try { localStorage.setItem("chart-stk-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-stn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartStk") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows || typeof mvReturns !== "function") { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "연속 오른 날 · 내린 날 · " + sym);
    const all = mvReturns(b.rows);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    STK_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.stn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const W = stkWindow(all, span);
    if (W.rets.length < STK_MIN) { add(box, "p", "표본 부족: 센 거래일이 " + W.rets.length + "일뿐입니다(" + STK_MIN + "일 이상이어야 셉니다).", "cddw"); return; }
    const S = stkStats(stkRuns(W.rets)), N = S.now, last = ymd(N.to);
    const big = add(box, "p", last + " 종가 기준 ", "stbig");
    if (N.dir) { add(big, "span", N.n + "거래일 연속 " + (N.dir > 0 ? "오름" : "내림"), tone(N.dir)); big.appendChild(document.createTextNode(" (그동안 " + pct(N.cum) + ")")); }
    else big.appendChild(document.createTextNode("보합(전일 종가와 같음)" + (N.n > 1 ? " " + N.n + "거래일" : "")));
    if (N.dir) add(box, "p", "이 기간에 끝난 연속 " + word(N.dir) + " " + S.total + "번 중 " + N.n + "일 이상 이어진 것은 " + S.ge + "번"
      + (S.lastGe ? "(가장 최근 " + ymd(S.lastGe.from) + " ~ " + ymd(S.lastGe.to) + ", " + S.lastGe.n + "일 " + pct(S.lastGe.cum) + ")." : " — 지금 연속이 이 기간에 가장 깁니다."));
    const lg = (x, w) => (x ? w + " " + x.n + "일(" + ymd(x.from) + " ~ " + ymd(x.to) + ", " + pct(x.cum) + (x === N ? ", 지금 이어지는 중" : "") + ")" : w + " 없음");
    add(box, "p", "가장 길었던 연속: " + lg(S.longUp, "오름") + " · " + lg(S.longDown, "내림") + ".");
    const mu = S.mean(1), md = S.mean(-1);
    if (mu != null && md != null) add(box, "p", "연속 오름은 평균 " + mu.toFixed(1) + "일(" + S.nUp + "번), 연속 내림은 평균 " + md.toFixed(1) + "일(" + S.nDown + "번)" + (S.flat ? ", 보합인 날 " + S.flat + "일" : "") + ".", "cddq");
    if (span && W.rets.length < span) add(box, "p", "시세가 짧아 " + W.rets.length + "거래일만 셌습니다.", "cddw");
    const wrap = add(box, "div", null, "stb"), top = Math.max(1, ...S.up, ...S.down), h = add(wrap, "div", null, "sth");
    add(h, "span", "연속"); add(h, "span", "오름(번)"); add(h, "span", "내림(번)");
    for (let k = 1; k <= STK_K; k++) {
      const me = N.dir && Math.min(STK_K, N.n) === k, r = add(wrap, "div", null, "str" + (me ? " me" : ""));
      add(r, "span", k === STK_K ? k + "일↑" : k + "일", "num");
      [[S.up, 1], [S.down, -1]].forEach(([c, d]) => { const cell = add(r, "div", null, "stc" + (me && N.dir === d ? " me" : "")), t = add(cell, "div", null, "stt"); t.setAttribute("aria-hidden", "true");
        add(t, "i", null, tone(d)).style.width = (c[k - 1] / top * 100).toFixed(1) + "%"; add(cell, "span", String(c[k - 1]), "num"); });
    }
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartStkGo"; go.dataset.n = String(span);   // 누르면 stkcmp.js 가 같은 기간으로 연다
    add(box, "small", "하루 = 전일 종가 대비 그날 종가(정규장 종가끼리). 같은 방향이 이어진 날 수를 한 묶음으로 세고, 보합(0.00%)인 날은 연속을 끊습니다. 막대 = 이 기간에 끝난 묶음의 길이별 횟수(지금 이어지는 연속은 아직 끝나지 않아 빼고, 파란 테두리 칸이 지금 길이). "
      + (W.cut ? "기간 첫 묶음은 그 앞에서 이어졌을 수 있습니다. " : "") + "센 날 " + W.rets[0].d + " ~ " + N.to + ", 저장된 확정 일봉 종가(분할 조정, 배당 미반영) 기준이라 받아 둔 지금 가격은 넣지 않았습니다. "
      + "지난 기록을 센 것일 뿐 다음 날의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartStk = paint;
  // 2026-12-28 09:11 개발 작업: 비교 탭 표 종목 이름을 누를 때 표의 기간을 이 칸에도 맞춘다(cmpgo.js CGO_PRE → stkcmp.js stcGoPre). 같은 값이면 아무것도 안 함
  window.stkSetSpan = v => { const n = +v; if (v == null || v === "" || !STK_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("chart-stk-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(dcaview.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
