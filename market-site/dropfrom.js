// dropfrom.js — 차트 탭 "고점에서 떨어진 뒤" 칸 (2026-12-22 개발 작업).
// 종가가 그때까지의 가장 높은 종가(고점)에서 처음으로 X% 이상 떨어진 날을 찾아, 그 뒤 얼마나 더 떨어졌는지, 고점을 되찾기까지 며칠 걸렸는지,
// 1·3개월(21·63거래일) 뒤 어디에 있었는지를 한 번 한 번 그대로 보인다. 고점을 되찾아야(종가 ≥ 고점) 다음 번을 센다 → 한 하락을 여러 번 세지 않는다.
// "떨어진 날"을 정할 때는 그날까지의 종가만 쓴다(뒷날 자료를 쓰지 않음). 고점은 저장된 기록 안에서만 안다 — 그 전에 더 높은 값이 있었을 수 있다.
// 번수가 적어(대개 10번 미만) 비율·구간 대신 목록과 가운데 값만 보이고 "표본 부족"을 적는다(고정 규칙 7-5·7-10).
// 지난 기록을 센 것일 뿐 — 신호·확률·예측·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다(받아 둔 지금 가격만 읽음). 글자는 textContent 로만 넣는다.
// ecomove.js 다음에 불러온다. dfpRows·dfpFind·dfpCalc 는 node 로 테스트할 수 있다.
const DFP_CUTS = [5, 10, 15, 20, 30], DFP_HS = [21, 63], DFP_NMIN = 10, DFP_SHOW = 5;
const dfpRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
const dfpMed = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// 확정 일봉(오래된 날이 앞) → 하락 [{p(고점 위치), i(처음 cut% 이상 떨어진 날), lo(그 뒤 되찾기 전까지 가장 낮은 종가 위치), b(고점을 되찾은 날 또는 null)}]
function dfpFind(R, cut) {
  const out = []; let p = 0, cur = null;
  for (let i = 1; i < R.length; i++) {
    if (R[i].c >= R[p].c) { if (cur) { cur.b = i; cur = null; } p = i; continue; }
    if (cur) { if (R[i].c < R[cur.lo].c) cur.lo = i; }
    else if (R[i].c <= R[p].c * (1 - cut / 100) * (1 + 1e-12)) { cur = { p, i, lo: i, b: null }; out.push(cur); }
  }
  return out;
}
// 한 종목·한 폭의 표 한 벌. down = 떨어진 날 종가에서 가장 낮은 종가까지 더 떨어진 %, back = 떨어진 날에서 되찾은 날까지 거래일, f = 21·63거래일 뒤 등락 %(아직이면 null)
function dfpCalc(rows, cut) {
  const R = dfpRows(rows), L = R.length - 1; if (L < 1) return { ok: false, len: R.length };
  const ch = (a, b) => (R[b].c / R[a].c - 1) * 100;
  const list = dfpFind(R, cut).map(x => ({ pd: R[x.p].d, pc: R[x.p].c, d: R[x.i].d, c: R[x.i].c, fall: ch(x.p, x.i), took: x.i - x.p, down: ch(x.i, x.lo), deep: ch(x.p, x.lo), lod: R[x.lo].d,
    back: x.b == null ? null : x.b - x.i, bd: x.b == null ? null : R[x.b].d, wait: x.b == null ? L - x.i : 0, f: DFP_HS.map(h => (x.i + h <= L ? ch(x.i, x.i + h) : null)) }));
  let p = 0; for (let i = 1; i <= L; i++) if (R[i].c >= R[p].c) p = i;
  const done = list.filter(x => x.back != null), base = DFP_HS.map(h => { const a = []; for (let i = 0; i + h <= L; i++) a.push(ch(i, i + h)); return dfpMed(a); });
  return { ok: true, len: R.length, from: R[0].d, last: R[L], peak: R[p], now: ch(p, L), list, n: list.length, done: done.length, back: dfpMed(done.map(x => x.back)), backMax: done.length ? Math.max(...done.map(x => x.back)) : null,
    down: dfpMed(list.map(x => x.down)), worst: list.length ? Math.min(...list.map(x => x.down)) : null, f: DFP_HS.map((h, j) => { const a = list.map(x => x.f[j]).filter(v => v != null); return { h, n: a.length, med: dfpMed(a), up: a.filter(v => v > 0).length, base: base[j] }; }) };
}
if (typeof module !== "undefined") module.exports = { DFP_CUTS, dfpRows, dfpFind, dfpCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-dfp-cut", NOW = 6 * 3600000; let cut = 10, all = false, shown = "";
  try { const v = +localStorage.getItem(KEY); if (DFP_CUTS.includes(v)) cut = v; } catch (e) { /* 기본 10% */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%"), tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ymd = d => d.slice(2).replace(/-/g, "/"), dd = v => (v == null ? "–" : (v % 1 ? v.toFixed(1) : v) + "일");
  function live(sym) { let g = null; try { g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) {} return g && g.price > 0 && Date.now() - g.at <= NOW ? g : null; }
  function make() {
    const st = document.createElement("style"), B = "#chartDfp";
    st.textContent = B + "{align-items:stretch}" + B + " .dfbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}" + B + " .wbtn{align-self:flex-start}"
      + B + " .dfh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:26%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDfp"; box.className = "cdd"; box.setAttribute("aria-label", "고점에서 떨어진 뒤");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-dfp]"), m = e.target.closest("button[data-dfpall]"); if (!b && !m) return;
      if (b) { cut = +b.dataset.dfp; all = false; try { localStorage.setItem(KEY, String(cut)); } catch (x) { /* 기억만 못 함 */ } } else all = !all;
      paint(); const f = box.querySelector(b ? '[data-dfp="' + cut + '"]' : "[data-dfpall]"); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  // 받아 둔 지금 가격(6시간 안)이 있으면 그 가격으로 고점까지를 한 줄 더 보인다. 없으면 감춘다
  function nowLine(box, T) {
    const p = box.querySelector(".dfnow"); if (!p) return; const g = live(shown); p.hidden = !g; if (!g) return;
    const k = new Date(g.at + 9 * 3600000).toISOString(), r = (g.price / T.peak.c - 1) * 100;
    const t = "지금 가격 " + usd(g.price) + "는 고점 종가보다 " + pct(r) + (r < 0 ? ". 고점까지 " + pct((T.peak.c / g.price - 1) * 100) + " 올라야 합니다." : "입니다.") + " (" + k.slice(5, 10).replace("-", "/") + " " + k.slice(11, 16) + " 한국시간에 받음)";
    if (p.textContent !== t) p.textContent = t;
  }
  let T0 = null;
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartEcm", "chartRch", "chartDsp", "chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartDfp") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null, T = b && b.rows ? dfpCalc(b.rows, cut) : null; if (!T || !T.ok) { box.hidden = true; box.textContent = ""; shown = ""; return; }
    if (sym !== shown) all = false; shown = sym; T0 = T; box.hidden = false; box.textContent = ""; add(box, "b", "고점에서 떨어진 뒤 · " + sym);
    const big = add(box, "p", null, "dfbig"), off = T.now < -0.05;
    if (off) { big.appendChild(document.createTextNode("지금 고점에서 ")); add(big, "span", pct(T.now), "num down"); big.appendChild(document.createTextNode(" · 되찾으려면 ")); add(big, "span", pct((T.peak.c / T.last.c - 1) * 100), "num"); }
    else big.textContent = "마지막 종가가 고점입니다";
    add(box, "p", ymd(T.last.d) + " 종가 " + usd(T.last.c) + " · 고점 " + usd(T.peak.c) + "(" + ymd(T.peak.d) + " 종가, 저장된 기록 안에서 가장 높음).");
    add(box, "p", "", "dfnow cddn"); nowLine(box, T);
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "떨어진 폭"); DFP_CUTS.forEach(v => { const x = add(g, "button", "\u2212" + v + "%"); x.type = "button"; x.dataset.dfp = String(v); x.setAttribute("aria-pressed", String(v === cut)); });
    const X = "\u2212" + cut + "%";
    if (!T.n) add(box, "p", "저장된 " + T.len + "거래일 동안 고점에서 " + cut + "% 이상 떨어진 적이 없습니다. 더 작은 폭을 골라 보세요.");
    else {
      add(box, "p", "저장된 " + T.len + "거래일 동안 고점에서 " + cut + "% 이상 떨어진 일이 " + T.n + "번 있었고, " + (T.done === T.n ? "모두" : T.done ? T.done + "번은" : "아직 한 번도") + (T.done ? " 고점을 되찾았습니다." : " 고점을 되찾지 못했습니다.") + (T.done ? " 되찾기까지 가운데 값 " + dd(T.back) + ", 가장 길게는 " + dd(T.backMax) + "(거래일)." : ""));
      add(box, "p", X + "에 닿은 날 종가에서 더 떨어진 폭은 가운데 값 " + pct(T.down) + ", 가장 컸을 때 " + pct(T.worst) + "였습니다.");
      const tbl = (label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(([h, s]) => { const th = add(hr, "th", h); th.scope = "col"; if (s) add(th, "small", s); }); return add(t, "tbody"); };
      add(box, "p", "한 번 한 번 보기", "dfh"); const tb = tbl("고점에서 떨어진 일마다 그 뒤", [["떨어진 날", "고점 날"], ["더 하락", "가장 낮은 날"], ["되찾기까지", "거래일"], ["1개월 뒤", ""], ["3개월 뒤", ""]]);
      const L = T.list.slice().reverse(); (all ? L : L.slice(0, DFP_SHOW)).forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th", ymd(x.d), "num"); th.scope = "row"; add(th, "small", "고점 " + ymd(x.pd));
        const c = add(tr, "td", x.down > -0.05 ? "없음" : pct(x.down), "num " + tone(x.down)); add(c, "small", ymd(x.lod)); const k = add(tr, "td", x.back == null ? "아직" : dd(x.back), "num"); add(k, "small", x.back == null ? x.wait + "일째" : ymd(x.bd));
        x.f.forEach(v => { add(tr, "td", v == null ? "아직" : pct(v), "num " + tone(v)); }); });
      if (L.length > DFP_SHOW) { const m = add(box, "button", all ? "최근 " + DFP_SHOW + "번만 보기" : L.length + "번 모두 보기", "wbtn"); m.type = "button"; m.dataset.dfpall = "1"; m.setAttribute("aria-expanded", String(all)); }
      const F = T.f.filter(x => x.n); if (F.length) add(box, "p", F.map(x => (x.h === 21 ? "1개월" : "3개월") + " 뒤 가운데 값 " + pct(x.med) + "(" + x.n + "번 중 " + x.up + "번 오름, 아무 날이나 고르면 " + pct(x.base) + ")").join(" · ") + ".");
      if (T.n < DFP_NMIN) add(box, "p", T.n + "번뿐이라 표본이 부족합니다. 차이는 우연일 수 있습니다.", "cddw");
      const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
      if (list.length > 1) {
        add(box, "p", "관심종목을 " + X + "로 세면", "dfh"); const t2 = tbl("관심종목마다 고점에서 떨어진 뒤", [["종목", "지금 고점 대비"], ["번수", "되찾음"], ["더 하락", "가운데 · 최대"], ["되찾기까지", "가운데 · 최대"]]); let diff = false;
        list.forEach(s => { const Q = s === sym ? T : dfpCalc(books[s].rows, cut); if (!Q.ok) return; if (Q.len !== T.len) diff = true; const tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(th, "small", Q.now < -0.05 ? pct(Q.now) : "고점");
          const n = add(tr, "td", Q.n + "번", "num"); add(n, "small", Q.n ? Q.done + "번" : ""); const w = add(tr, "td", Q.n ? pct(Q.down) : "–", "num " + tone(Q.down)); if (Q.n) add(w, "small", pct(Q.worst)); const k = add(tr, "td", Q.done ? dd(Q.back) : Q.n ? "아직" : "–", "num"); if (Q.done) add(k, "small", dd(Q.backMax)); });
        add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 되찾기까지는 이미 되찾은 것만 센 값이라, 아직 못 되찾은 하락이 있으면 실제보다 짧게 보입니다." + (diff ? " 기록 길이가 다른 종목은 지나온 시기가 달라 그대로 견주기 어렵습니다." : ""));
      }
    }
    // 2026-12-31 07:10 개발 작업: 비교 탭 "고점에서 떨어진 뒤" 표(dfpcmp.js)를 이 칸에서 고른 폭 그대로 연다. 누르면 dfpcmp.js 가 듣는다(streak.js #chartStkGo 와 같은 방식)
    const go = add(box, "button", "비교 탭에서 " + X + "로 관심종목 견주기", "wbtn"); go.type = "button"; go.id = "chartDfpGo"; go.dataset.cut = String(cut);
    add(box, "small", "고점 = 그날까지 저장된 종가 가운데 가장 높은 값. 저장된 기록이 " + T.from + "부터라 그 전에 더 높은 값이 있었다면 알 수 없습니다. 떨어진 날 = 종가가 고점에서 처음으로 " + cut + "% 이상 낮아진 날이며, 종가로 고점을 되찾은 뒤에야 다음 번을 셉니다. 1·3개월 = 21·63거래일, 등락은 떨어진 날 종가 기준. "
      + "가격: 저장된 확정 일봉 " + T.from + " ~ " + T.last.d + "(분할 조정, 배당 미반영). 이 기간의 시장 흐름이 그대로 담긴 지난 기록일 뿐 앞으로도 되찾는다는 뜻이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartDfp = paint;
  // 2026-12-31 07:31 개발 작업: 비교 탭 "고점에서 떨어진 뒤" 표 종목 이름을 누를 때 표의 폭을 이 칸에도 맞춘다(cmpgo.js CGO_PRE → dfpcmp.js dfcGoPre).
  //   폭 목록(DFP_CUTS)에 없는 값은 무시. 같은 폭이어도 "더 보기"(all)는 접어 처음 모양으로. 기억(localStorage)도 그 폭으로
  window.dfpSetCut = v => { const n = +v; if (v == null || v === "" || !DFP_CUTS.includes(n)) return; if (n === cut && !all) return; cut = n; all = false;
    try { localStorage.setItem(KEY, String(cut)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  setInterval(() => { if (document.hidden || typeof currentTab === "undefined" || currentTab !== "chart" || !shown || !T0) return; const box = document.getElementById("chartDfp"); if (box && !box.hidden) { try { nowLine(box, T0); } catch (e) {} } }, 3000);
})();
