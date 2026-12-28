// mav.js — 차트 탭 "이동평균선과의 거리" 칸 (2026-12-22 개발 작업).
// 저장된 확정 일봉 종가로 20일·50일·200일 단순 이동평균(그날까지 n거래일 종가 평균)을 계산하고,
// 마지막 종가가 각 선보다 몇 % 위·아래인지, 같은 쪽에 며칠째 있는지, 선이 최근 20거래일 동안 오르내린 폭,
// 고른 기간 중 선 위에 있던 날의 비율, 지금보다 더 멀리 떨어져 있던 날이 며칠이었는지, 50일선과 200일선이 마지막으로 엇갈린 날을 보인다.
// 지난 기록을 재고 센 것일 뿐 — 선을 넘는 것을 신호로 쓰지 않고, 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-25: 같은 칸 안에 "종가가 선을 넘은 날 뒤"(mavAfter) — 넘은 날 찾기·며칠 뒤 등락·겹침 없이 세기·윌슨 구간은 macdx.js 의 mcx… 함수를 그대로 쓴다(MACD 칸과 같은 셈).
// gap.js 다음에 불러온다. mavSma·mavLine·mavCross 는 node 로 테스트할 수 있다.
const MAV_LINES = [20, 50, 200], MAV_SPANS = [["1년", 252], ["전체", 0]], MAV_SLOPE = 20, MAV_HS = [5, 10, 20], MAV_NMIN = 10, MAV_SHORT = 3, MAV_LIST = 6;   // 표시용 관습값: 흔히 쓰는 세 선, 기울기는 20거래일 전 선 값과 견줌
// 값 배열의 n개 단순 평균(그날 포함). 앞의 n−1개는 null
function mavSma(values, n) {
  const out = new Array(values.length).fill(null); let s = 0;
  for (let i = 0; i < values.length; i++) { s += values[i]; if (i >= n) s -= values[i - n]; if (i >= n - 1) out[i] = s / n; }
  return out;
}
const mavRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 선 하나의 요약. span = 비율·순위를 셀 최근 거래일 수(0 = 선이 있는 날 전부)
// {n, ready, have, ma, dist(%), side(1 위 / −1 아래 / 0 같음), run(같은 쪽 며칠째), runFrom, runCut(선이 처음 생긴 날까지 이어짐),
//  slope(최근 20거래일 선 변화 %), days(센 날), above(위에 있던 날), further(지금보다 같은 쪽으로 더 멀었던 날), top·low({d, v} 가장 멀리 위·아래)}
function mavLine(rows, n, span) {
  const R = mavRows(rows), C = R.map(x => x.c), M = mavSma(C, n), L = R.length - 1;
  if (L < 0 || M[L] == null) return { n, ready: false, have: R.length };
  const dist = i => (C[i] / M[i] - 1) * 100, sideOf = i => (C[i] > M[i] ? 1 : C[i] < M[i] ? -1 : 0), side = sideOf(L), d = dist(L);
  let k = L; while (k - 1 >= 0 && M[k - 1] != null && sideOf(k - 1) === side) k--;
  const first = M.findIndex(v => v != null), from = span ? Math.max(first, R.length - span) : first;
  let above = 0, further = 0, top = null, low = null;
  for (let i = from; i <= L; i++) {
    const v = dist(i); if (v > 0) above++;
    if (i < L && ((side > 0 && v > d) || (side < 0 && v < d))) further++;
    if (!top || v >= top.v) top = { d: R[i].d, v }; if (!low || v <= low.v) low = { d: R[i].d, v };
  }
  return { n, ready: true, have: R.length, ma: M[L], close: C[L], date: R[L].d, dist: d, side, run: L - k + 1, runFrom: R[k].d, runCut: k === first,
    slope: L - MAV_SLOPE >= 0 && M[L - MAV_SLOPE] != null ? (M[L] / M[L - MAV_SLOPE] - 1) * 100 : null,
    days: L - from + 1, above, further, top, low, from: R[from].d };
}
// 짧은 선(a)과 긴 선(b)이 엇갈린 날. {ready, gap(짧은 선이 긴 선보다 %), side, crosses: [{d, dir: 1 위로 / −1 아래로}], last, since(마지막으로 엇갈린 뒤 거래일 수), first(두 선이 다 있는 첫날)}
function mavCross(rows, a, b) {
  const R = mavRows(rows), C = R.map(x => x.c), A = mavSma(C, a), B = mavSma(C, b), L = R.length - 1;
  if (L < 0 || A[L] == null || B[L] == null) return { ready: false };
  const sg = i => (A[i] > B[i] ? 1 : A[i] < B[i] ? -1 : 0), first = B.findIndex(v => v != null), crosses = [];
  let prev = sg(first), lastI = null;
  for (let i = first + 1; i <= L; i++) { const s = sg(i); if (!s) continue; if (prev && s !== prev) { crosses.push({ d: R[i].d, dir: s }); lastI = i; } prev = s; }   // 두 선이 같은 값인 날은 건너뛰고 그 앞뒤 쪽을 견준다
  return { ready: true, gap: (A[L] / B[L] - 1) * 100, side: sg(L), crosses, last: crosses.length ? crosses[crosses.length - 1] : null, since: lastI == null ? null : L - lastI, first: R[first].d, to: R[L].d };
}
// 종가가 n일선을 넘은 날과 그 뒤 움직임. 그날의 선은 그날까지의 종가만으로 셈한다(뒤의 날을 쓰지 않음). span = 최근 거래일 수(0 = 선이 있는 날 전부)
// F = macdx.js 의 셈 함수 묶음. 종가가 선과 꼭 같은 날은 넘은 것으로 세지 않고 앞 상태를 잇는다(mcxCross)
// {ok, R, from, total, state("up"|"dn"|"flat"), run(넘은 날 = 1일째), up·dn {idx, segs, last, since, after, seg, hs[{h, sp, apart, ci, wait}]}, base[h 마다 모든 날]}
function mavAfter(rows, n, span, F) {
  const R = mavRows(rows), L = R.length - 1, first = n - 1; if (R.length < n + 1) return { ok: false, n, have: R.length, need: n + 1 };
  const C = R.map(x => x.c), M = mavSma(C, n), X = F.mcxCross(M.map((m, i) => (m == null ? null : C[i] - m))), from = span ? Math.max(first, R.length - span) : first;
  const all = []; for (let i = from; i <= L; i++) all.push(i);
  const lastX = X.list.length ? X.list[X.list.length - 1] : null, st = X.sign[L];
  const side = k => {
    const pick = []; X.list.forEach((x, j) => { if (x.k === k && x.i >= from) pick.push(j); });
    const idx = pick.map(j => X.list[j].i), segs = F.mcxSegs(R, X.list, pick), done = segs.filter(s => !s.open), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, segs, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (C[L] / C[last] - 1) * 100,
      seg: { n: done.length, days: F.mcxMed(done.map(s => s.n)), short: done.filter(s => s.n <= MAV_SHORT).length, ret: F.mcxSum(done.map(s => s.ret)) },
      hs: MAV_HS.map(h => { const ok = idx.filter(i => i + h <= L), as = F.mcxSum(F.mcxFwd(R, F.mcxApart(ok, h), h));
        return { h, sp: F.mcxSum(F.mcxFwd(R, idx, h)), apart: as, ci: as.n >= MAV_NMIN ? F.mcxWilson(as.up, as.n) : null, wait: idx.length - ok.length }; }) };
  };
  return { ok: true, n, R, from, total: all.length, state: st > 0 ? "up" : st < 0 ? "dn" : "flat", run: lastX ? L - lastX.i + 1 : null, lastX, up: side("up"), dn: side("dn"), base: MAV_HS.map(h => F.mcxSum(F.mcxFwd(R, all, h))) };
}
if (typeof module !== "undefined") module.exports = { mavSma, mavLine, mavCross, mavAfter, MAV_LINES, MAV_SLOPE, MAV_HS };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252, xn = 20, xs = "up";   // 기억: "252"(예전 꼴) 또는 "252|50|dn"(센 기간 | 넘은 선 | 쪽)
  try { const v = String(localStorage.getItem("chart-mav-n") || "").split("|"); if (MAV_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (MAV_LINES.indexOf(+v[1]) >= 0) xn = +v[1]; if (v[2] === "dn") xs = "dn"; } catch (e) { /* 기본 1년 · 20일선 · 위로 */ }
  const pct = (v, k) => (Math.abs(v) < 0.5 * Math.pow(10, -(k == null ? 1 : k)) ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 1 : k) + "%";
  const tone = v => (v > 0 ? "up" : v < 0 ? "down" : ""), ymd = d => d.slice(2).replace(/-/g, "/"), per = (k, n) => (n ? Math.round(k / n * 100) : 0) + "%";
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartMav{align-items:stretch}#chartMav .wbtn{align-self:flex-start}#chartMav .seg{align-self:flex-start;background:var(--bg)}#chartMav .seg button{min-height:40px}#chartMav .mvbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartMav .mvb{display:flex;flex-direction:column;gap:2px;margin:4px 0}#chartMav .mvh,#chartMav .mvr{display:grid;grid-template-columns:50px minmax(0,1fr) 74px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartMav .mvh{font-size:11.5px;color:var(--muted);padding-bottom:2px}#chartMav .mvr{padding:7px 0;border-top:1px solid var(--line);align-items:start}#chartMav .mvh .num,#chartMav .mvr>.num{text-align:right}"
      + "#chartMav .mvr>span:first-child{color:var(--ink);font-weight:600;padding-top:1px}#chartMav .mvm{display:flex;flex-direction:column;gap:3px;min-width:0}"
      + "#chartMav .mvt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartMav .mvt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + "#chartMav .mvt i{position:absolute;top:0;bottom:0;border-radius:3px}#chartMav .mvt i.up{background:var(--up)}#chartMav .mvt i.down{background:var(--down)}"
      + "#chartMav .mvm small{font-size:11.5px;color:var(--muted);line-height:1.4}#chartMav .mvm small span{white-space:nowrap}#chartMav .mvp{display:flex;flex-direction:column;align-items:flex-end;min-width:0}"
      + "#chartMav .mvxh{font-size:14px;color:var(--ink);font-weight:600;margin-top:10px;padding-top:12px;border-top:1px solid var(--line)}#chartMav .mvxg{display:flex;flex-wrap:wrap;gap:8px}#chartMav table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}"
      + "#chartMav th,#chartMav td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}#chartMav thead th{font-size:11.5px;color:var(--soft)}#chartMav th:first-child{text-align:left;width:21%}"
      + "#chartMav td small,#chartMav th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}#chartMav details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}#chartMav details summary::before{content:\"▸\";margin-right:6px}#chartMav details[open] summary::before{content:\"▾\"}"
      + "#chartMav .mvp>span{font-weight:600}#chartMav .mvp small{font-size:11px;color:var(--muted);white-space:nowrap}#chartMav .mvr.wait>span:nth-child(2){grid-column:2/-1;color:var(--muted)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMav"; box.className = "cdd"; box.setAttribute("aria-label", "이동평균선과의 거리");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-mvn],button[data-mvxn],button[data-mvxs]"); if (!b) return; const D = b.dataset, q = D.mvn != null ? '[data-mvn="' + D.mvn + '"]' : D.mvxn != null ? '[data-mvxn="' + D.mvxn + '"]' : '[data-mvxs="' + D.mvxs + '"]';
      if (D.mvn != null) span = +D.mvn; else if (D.mvxn != null) xn = +D.mvxn; else xs = D.mvxs; try { localStorage.setItem("chart-mav-n", span + "|" + xn + "|" + xs); } catch (x) {}
      paint(); const f = box.querySelector(q); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function row(wrap, x, top) {
    const r = add(wrap, "div", null, "mvr" + (x.ready ? "" : " wait")); add(r, "span", x.n + "일선");
    if (!x.ready) { add(r, "span", "저장 일봉이 " + x.have + "일뿐이라 아직 없음(" + x.n + "일 이상 쌓이면 표시)"); return; }
    const m = add(r, "div", null, "mvm"), t = add(m, "div", null, "mvt"); t.setAttribute("aria-hidden", "true");
    const w = Math.min(50, Math.abs(x.dist) / top * 50), bar = add(t, "i", null, tone(x.dist)); bar.style.width = w.toFixed(1) + "%"; bar.style.left = (x.dist < 0 ? 50 - w : 50).toFixed(1) + "%";
    const sm = add(m, "small");
    add(sm, "span", "선 " + usd(x.ma)); sm.appendChild(document.createTextNode(" · "));
    add(sm, "span", x.side ? (x.side > 0 ? "위로 " : "아래로 ") + (x.runCut ? x.run + "일 이상" : x.run + "일째") + "(" + ymd(x.runFrom) + "부터)" : "선과 같은 값");
    if (x.slope != null) { sm.appendChild(document.createTextNode(" · ")); add(sm, "span", "선 20일 변화 " + pct(x.slope)); }
    if (x.side) { sm.appendChild(document.createTextNode(" · ")); add(sm, "span", (x.side > 0 ? "더 멀리 위였던 날 " : "더 멀리 아래였던 날 ") + x.further + "일 / " + x.days + "일"); }
    const p = add(r, "div", null, "mvp"); add(p, "span", pct(x.dist), "num " + tone(x.dist)); add(p, "small", "위에 " + per(x.above, x.days), "num");
  }
  const segX = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  // "종가가 선을 넘은 날 뒤" — macdx.js 의 셈 함수가 아직 없으면(파일을 못 읽음) 그리지 않는다
  function crossPart(box, rows) {
    if (typeof mcxCross !== "function" || typeof mcxSegs !== "function" || typeof mcxSum !== "function" || typeof mcxFwd !== "function") return;
    const T = mavAfter(rows, xn, span, { mcxCross, mcxSegs, mcxSum, mcxFwd, mcxApart, mcxWilson, mcxMed }), LN = xn + "일선", h = add(box, "p", "종가가 " + LN + "을 넘은 날 뒤", "mvxh"); h.id = "chartMavX";
    const g = add(box, "div", null, "mvxg"); segX(g, "넘은 선", MAV_LINES.map(n => [n + "일선", n]), xn, "mvxn"); segX(g, "어느 쪽으로 넘은 날", [["위로 넘은 날", "up"], ["아래로 넘은 날", "dn"]], xs, "mvxs");
    if (!T.ok) { add(box, "p", "저장 일봉이 " + T.have + "일뿐이라 " + LN + "을 넘은 날을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, E = R.length - 1, Z = T[xs], lab = xs === "up" ? "위로 넘은 날" : "아래로 넘은 날", back = xs === "up" ? "아래로" : "위로";
    const big = add(box, "p", "지금 종가는 ", "mvbig"); add(big, "span", LN + (T.state === "flat" ? "과 같음" : T.state === "up" ? " 위" : " 아래"), "num");
    big.appendChild(document.createTextNode(T.lastX ? " · " + ymd(R[T.lastX.i].d) + "에 " + (T.lastX.k === "up" ? "위로" : "아래로") + " 넘은 날부터 " + T.run + "거래일째" : " · 저장된 기록에서는 한 번도 넘지 않음"));
    add(box, "p", ymd(R[T.from].d) + " ~ " + ymd(R[E].d) + " " + T.total + "거래일에 위로 넘은 날 " + T.up.idx.length + "번 · 아래로 넘은 날 " + T.dn.idx.length + "번."
      + (Z.idx.length ? " 가장 최근 " + lab + "은 " + ymd(R[Z.last].d) + (Z.since ? " — 그 뒤 " + Z.since + "거래일 동안 " + pct(Z.after) + "." : " — 마지막 거래일입니다.") : " " + lab + "이 없어 아래에는 모든 날의 움직임만 적습니다."));
    const t = add(box, "table"); t.setAttribute("aria-label", LN + "을 " + lab + "과 모든 날의 며칠 뒤 등락"); const hr = add(add(t, "thead"), "tr");
    [["뒤", ""], [lab, "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, s]) => { const th = add(hr, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
    const tb = add(t, "tbody"), rate = r => (r == null ? "–" : Math.round(r * 100) + "%"), val = v => (v == null ? "–" : pct(v)), tn = v => (v == null || Math.abs(v) < 0.05 ? "" : tone(v));
    Z.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"), B = T.base[j]; th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", val(x.sp.med), "num " + tn(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + val(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", rate(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : !x.ci ? "표본 부족(" + x.apart.n + "번)" : rate(x.apart.ratio) + " (" + rate(x.ci[0]) + "~" + rate(x.ci[1]) + ")");
      const d = add(tr, "td", val(B.med), "num " + tn(B.med)); add(d, "small", "오른 " + rate(B.ratio) + " · " + B.n + "번");
    });
    if (Z.hs.some(x => x.sp.n && !x.ci)) add(box, "p", "\"표본 부족\"은 서로 겹치지 않는 날이 " + MAV_NMIN + "번이 안 된다는 뜻입니다. 그 줄만으로 높다·낮다를 말하기 어렵습니다.", "cddw");
    if (Z.idx.length) {
      const G = Z.seg, open = Z.segs.find(s => s.open);
      add(box, "p", G.n ? lab.replace(" 날", "") + " 뒤 " + back + " 다시 넘을 때까지 가운데 값 " + G.days + "거래일이 걸렸습니다(끝난 " + G.n + "번 가운데 " + G.short + "번은 " + MAV_SHORT + "거래일 안에 되돌아감). 그 사이 종가 등락은 가운데 값 " + pct(G.ret.med) + ", 오른 것 " + G.ret.up + "번."
        + (open ? " 지금 이어지는 " + open.n + "거래일(" + pct(open.ret) + ")은 아직 끝나지 않아 세지 않았습니다." : "") : "넘은 뒤 " + back + " 다시 넘은 적이 아직 없습니다.");
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(MAV_LIST, Z.segs.length) + "개)"); const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["넘은 날", "이어진 날"], ["그 사이 등락", "다시 넘은 날까지"], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, s]) => { const th = add(h2, "th", a); th.scope = "col"; if (s) add(th, "small", s); });
      const tb2 = add(t2, "tbody");
      Z.segs.slice(-MAV_LIST).reverse().forEach(u => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[u.a].d), "num"); th.scope = "row"; add(th, "small", u.n + "거래일" + (u.open ? " · 진행 중" : ""));
        const c = add(tr, "td", u.n ? pct(u.ret) : "–", "num " + (u.n ? tn(u.ret) : "")); add(c, "small", u.open ? "아직 안 끝남" : ymd(R[u.b].d));
        [5, 20].forEach(k => { const f = u.a + k <= E ? (R[u.a + k].c / R[u.a].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tn(f)); }); });
    }
    const xg = add(box, "button", "비교 탭에서 넘은 횟수 견주기", "wbtn"); xg.type = "button"; xg.id = "chartMavXGo"; xg.dataset.v = ["x", xn, xs, span].join("|");   // 누르면 mavcmp.js 가 같은 선 · 쪽 · 기간으로 "선을 넘은 횟수" 보기를 연다(2026-12-25)
    add(box, "small", "넘은 날 = 종가가 그날의 선 반대쪽으로 처음 간 날(그날까지의 종가만으로 셈). 며칠 뒤 = 넘은 날 종가에서 그 거래일 수 뒤 종가까지. 모든 날 = 센 기간의 모든 날에서 같은 거래일 수 뒤(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 겹치지 않는 날만 남겨 센 비율과 95% 윌슨 구간(" + MAV_NMIN + "번 이상일 때만). "
      + "넘었는지는 장이 끝나야 알 수 있고 수수료·세금·환율·배당은 넣지 않았습니다. 지난 기록을 센 것일 뿐 신호가 아닙니다.");
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartGap", "chartWkd", "chartStk", "chartDca", "chartKrw", "chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMav") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "이동평균선과의 거리 · " + sym);
    const L = MAV_LINES.map(n => mavLine(b.rows, n, span)), ok = L.filter(x => x.ready);
    if (!ok.length) { add(box, "p", "저장 일봉이 " + L[0].have + "일뿐이라 " + MAV_LINES[0] + "일선도 아직 계산할 수 없습니다.", "cddw"); return; }
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
    MAV_SPANS.forEach(([t, n]) => { const x = add(seg, "button", t); x.type = "button"; x.dataset.mvn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    const z = ok[ok.length - 1], big = add(box, "p", ymd(z.date) + " 종가 " + usd(z.close) + " — " + z.n + "일선보다 ", "mvbig");
    add(big, "span", pct(z.dist), "num " + tone(z.dist));
    const ups = ok.filter(x => x.side > 0).map(x => x.n + "일"), downs = ok.filter(x => x.side < 0).map(x => x.n + "일");
    add(box, "p", (ups.length ? ups.join("·") + "선 위" : "") + (ups.length && downs.length ? ", " : "") + (downs.length ? downs.join("·") + "선 아래" : "") + "에 있습니다." + (ok.length < L.length ? " (" + L.filter(x => !x.ready).map(x => x.n + "일선").join("·") + "은 시세가 짧아 아직 없음)" : ""));
    const top = Math.max(0.5, ...ok.map(x => Math.abs(x.dist))), wrap = add(box, "div", null, "mvb"), h = add(wrap, "div", null, "mvh");
    add(h, "span", "선"); add(h, "span", "거리 (가운데 = 선)"); add(h, "span", "지금 거리", "num");
    L.forEach(x => row(wrap, x, top));
    const X = mavCross(b.rows, 50, 200);
    if (X.ready) {
      const inSpan = span ? X.crosses.filter(c => c.d >= ok[0].from) : X.crosses;
      add(box, "p", "50일선이 200일선보다 " + pct(X.gap) + (X.side > 0 ? " 위" : X.side < 0 ? " 아래" : "") + ". "
        + (X.last ? "마지막으로 엇갈린 날은 " + ymd(X.last.d) + "(50일선이 " + (X.last.dir > 0 ? "위로" : "아래로") + " 넘음, " + (X.since ? "그 뒤 " + X.since + "거래일" : "마지막 거래일") + ")" + (span ? ", 센 기간 안에 엇갈린 횟수 " + inSpan.length + "번." : ", 두 선이 다 있는 " + ymd(X.first) + " 이후 " + X.crosses.length + "번.")
          : "두 선이 다 있는 " + ymd(X.first) + " 이후 엇갈린 적이 없습니다."), "cddq");
    }
    if (span && ok.some(x => x.days < span)) add(box, "p", "선이 생긴 뒤 날이 " + span + "거래일보다 짧은 선은 있는 날만 셌습니다(" + ok.filter(x => x.days < span).map(x => x.n + "일선 " + x.days + "일").join(", ") + ").", "cddw");
    crossPart(box, b.rows);
    add(box, "small", "N일선 = 그날까지 N거래일 종가의 단순 평균(차트의 5일선·20일선과 같은 방식). 거리 = 마지막 종가 ÷ 선 − 1. 며칠째 = 종가가 선의 같은 쪽에 이어서 있었던 거래일 수(\"이상\"은 선이 처음 생긴 날까지 이어짐). "
      + "선 20일 변화 = 지금 선 값 ÷ 20거래일 전 선 값 − 1. 위에 있던 날·더 멀리 있던 날 = 고른 기간(1년 = 최근 252거래일, 선이 있는 날만) 중 종가가 선 위였던 날 비율과, 지금보다 같은 쪽으로 더 멀리 떨어져 있던 날 수. "
      + "50일선이 200일선을 위로 넘는 것을 흔히 골든크로스, 아래로 넘는 것을 데드크로스라고 부르지만 여기서는 날짜만 적고 신호로 쓰지 않습니다. "
      + "저장된 확정 일봉 종가(분할 조정, 배당 미반영) " + mavRows(b.rows)[0].d + " ~ " + z.date + " 기준이라 받아 둔 지금 가격은 넣지 않았습니다. 지난 기록을 잰 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartMavGo";   // 누르면 mavcmp.js 가 연다(2026-12-22 09:31)
  }
  window.paintChartMav = paint;
  // 2026-12-28 09:51: 비교 탭 평균선 표(mavcmp.js mvcGoPre, "선을 넘은 횟수" 보기)가 종목 이름을 눌러 이 칸으로 보낼 때 표의 센 기간 · 넘은 선 · 쪽으로 맞춘다.
  //   셋을 따로 본다(맞는 것만 바꿈). 목록 밖 값 · null · 빈 글이면 그 하나는 그대로, 바뀐 것이 없으면 다시 그리지 않음
  window.mavSetPick = (sp, n, side) => { let ch = false;
    if (sp != null && sp !== "" && MAV_SPANS.some(x => x[1] === +sp) && +sp !== span) { span = +sp; ch = true; }
    if (n != null && n !== "" && MAV_LINES.indexOf(+n) >= 0 && +n !== xn) { xn = +n; ch = true; }
    if ((side === "up" || side === "dn") && side !== xs) { xs = side; ch = true; }
    if (!ch) return; try { localStorage.setItem("chart-mav-n", span + "|" + xn + "|" + xs); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(gap.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
