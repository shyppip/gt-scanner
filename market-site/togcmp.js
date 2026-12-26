// togcmp.js — 비교 탭 "같은 날 함께 내린 정도" 표 (2026-12-25 개발 작업).
// 상관계수 표는 두 종목씩만 본다. 이 표는 관심종목 전체가 같은 날 한꺼번에 내린 날이 며칠이었는지, 그런 날 어느 종목이 함께 내리고 어느 종목이 올랐는지를 본다.
// 셈: 종가 기준 하루 등락의 부호만 센다(0% 는 오름도 내림도 아님). "거의 모두" = 종목 수의 5분의 4 이상(올림). 이 기준은 결과를 보기 전에 정한 값 — 결과를 보고 바꾸지 말 것.
// 종목마다의 줄은 그 종목을 뺀 "나머지"의 5분의 4 이상이 내린 날로 센다(자기 자신을 넣으면 함께 내린 비율이 저절로 높아진다).
// "따로 움직였다면" = 종목마다 내린 날의 비율은 그대로 두고 서로 관계없이 움직였다고 볼 때 나올 날 수(포아송 이항 분포의 정확한 셈). 견주는 잣대일 뿐 예측이 아니다.
// 저장 일봉이 고른 기간보다 짧은 종목은 빼고 이름을 적는다. 커넥터를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만 넣는다. 점수 · 순위 · 매수·매도 판단을 만들지 않는다.
// avgcmp.js 바로 뒤에 불러온다. tgdNeed · tgdCalc · tgdExpect · tgdMed · tgdSort 는 node 로 테스트할 수 있다.
const TGD_NS = [60, 252], TGD_LEAST = 4, TGD_FEW = 10;
const tgdNeed = m => Math.ceil(m * 4 / 5);
const tgdMed = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), k = b.length >> 1; return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
// P = 종목마다 그 일이 생기는 비율 → 서로 관계없을 때 need 개 이상 함께 생길 확률
function tgdExpect(P, need) { let q = [1]; P.forEach(p => { const n = new Array(q.length + 1).fill(0); q.forEach((v, i) => { n[i] += v * (1 - p); n[i + 1] += v * p; }); q = n; }); return q.slice(need).reduce((a, b) => a + b, 0); }
// map: {종목: [{d, c}] 오래된 것부터}, syms: 볼 종목, n: 거래일 수 → {ok, n, used, short 기간이 모자라 뺀 종목, need, days: [{d, up, dn, med, z}], cnt: {dn, up, mix}, exp: {dn, up}, rows: [{sym, k 나머지가 거의 모두 내린 날, dn, up, med, base 모든 날 중 내린 비율}]}
function tgdCalc(map, syms, n) {
  const ref = syms.reduce((a, s) => { const R = map[s] || [], e = R.length ? R[R.length - 1].d : ""; return !a || e > a.e || (e === a.e && R.length > a.R.length) ? { e, R } : a; }, null);
  const D = ref ? ref.R.slice(-(n + 1)).map(x => x.d) : [], out = { ok: false, n, used: [], short: [], need: 0, days: [], cnt: { dn: 0, up: 0, mix: 0 }, exp: null, rows: [] };
  if (D.length < n + 1) { out.short = syms.slice(); return out; } out.from = D[0];   // 첫 등락의 앞 거래일(holdtog.js 가 읽는다)
  const G = {}; syms.forEach(s => { const M = new Map((map[s] || []).map(x => [x.d, x.c])); if (D.every(d => M.get(d) > 0)) { G[s] = D.slice(1).map((d, i) => (M.get(d) / M.get(D[i]) - 1) * 100); out.used.push(s); } else out.short.push(s); });
  const U = out.used, m = U.length; if (m < TGD_LEAST) return out;
  out.ok = true; out.need = tgdNeed(m);
  for (let i = 0; i < n; i++) { const g = U.map(s => G[s][i]), up = g.filter(v => v > 0).length, dn = g.filter(v => v < 0).length, z = dn >= out.need ? "dn" : up >= out.need ? "up" : "mix"; out.cnt[z]++; out.days.push({ d: D[i + 1], up, dn, med: tgdMed(g), z, rose: z === "dn" ? U.filter((_, j) => g[j] > 0) : [] }); }
  const rate = f => U.map(s => G[s].filter(f).length / n); out.exp = { dn: tgdExpect(rate(v => v < 0), out.need) * n, up: tgdExpect(rate(v => v > 0), out.need) * n };
  const no = tgdNeed(m - 1);
  out.rows = U.map(s => { const own = []; for (let i = 0; i < n; i++) if (out.days[i].dn - (G[s][i] < 0 ? 1 : 0) >= no) own.push(G[s][i]); return { sym: s, k: own.length, dn: own.filter(v => v < 0).length, up: own.filter(v => v > 0).length, med: tgdMed(own), base: G[s].filter(v => v < 0).length / n }; });
  return out;
}
// key: "order" 내 순서 | "dn" 함께 내린 비율 | "med" 그런 날 보통 등락 | "base" 모든 날 내린 비율. 셀 날이 없는 종목은 맨 아래
function tgdSort(rows, key, dir) {
  if (key === "order") return rows.slice(); const v = r => (key === "dn" ? (r.k ? r.dn / r.k : null) : r[key]);
  return rows.map((r, i) => [r, v(r), i]).sort((a, b) => (a[1] == null || b[1] == null ? (a[1] == null) - (b[1] == null) || a[2] - b[2] : (a[1] - b[1]) * dir || a[2] - b[2])).map(x => x[0]);
}
if (typeof module !== "undefined") module.exports = { TGD_NS, TGD_LEAST, tgdNeed, tgdMed, tgdExpect, tgdCalc, tgdSort };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { n: 252, key: "order", dir: 1 }, NS = "http://www.w3.org/2000/svg", HEADS = [["order", "종목"], ["dn", "함께 내림"], ["med", "그런 날 보통"], ["base", "모든 날 내림"]];
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), md = d => d.slice(5).replace("-", "/"), ymd = d => d.slice(2).replace(/-/g, "/"), r0 = v => Math.round(v * 100) + "%";
  const pct = v => { const t = Math.abs(v).toFixed(1); return (t === "0.0" ? "" : v > 0 ? "+" : "\u2212") + t + "%"; }, tone = v => (Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down");
  function box() {
    let b = $id("cmpTgdBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpTgdBox"; b.setAttribute("aria-label", "같은 날 함께 내린 정도");
      const st = make("style"), T = "#cmpTgdTable";
      st.textContent = "#cmpTgdBox{display:flex;flex-direction:column;gap:10px}#cmpTgdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpTgdBox .tgv{align-self:flex-start;max-width:100%}#cmpTgdBox .tgv button{min-height:40px;padding:6px 12px}"
        + "#view-compare.ui2col>#cmpTgdBox{grid-column:1/-1;grid-row:55}"   // 넓은 화면 2단: "그날부터 거래된 평균 가격"(avgcmp.js 54번째 줄) 아래 가로 전체
        + "#cmpTgdBox .tgh{margin:4px 0 -4px;font-size:13px;font-weight:600;color:var(--ink)}#cmpTgdPic{max-width:480px}#cmpTgdPic svg{display:block;width:100%;height:auto}#cmpTgdPic div{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--muted)}"
        + "#cmpTgdLast{display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--soft)}#cmpTgdLast p{margin:0;line-height:1.5;word-break:keep-all}#cmpTgdLast b{color:var(--ink);font-weight:600}"
        + T + "{table-layout:fixed;width:100%}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th button{width:100%;min-height:44px;padding:9px 8px 9px 0;font-size:12px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:10px}" + T + " thead th[aria-sort] button{color:var(--ink);font-weight:600}"
        + T + " tbody th .go{padding:9px 0 9px 10px;gap:5px;font-size:13px}" + T + " td{padding:9px 8px 9px 0;font-size:13px;vertical-align:top}" + T + " td small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.5;font-family:var(--body)}" + T + " td small.tgf{color:var(--ma5)}";
      b.appendChild(st); b.appendChild(make("h2", "같은 날 함께 내린 정도", "dsh"));
      const g = make("div", null, "seg tgv"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "볼 기간"); TGD_NS.forEach(v => { const x = make("button", "지난 " + v + "거래일"); x.type = "button"; x.dataset.tgdn = String(v); g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpTgdScope", "같은 날 함께 내린 정도"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpTgdSum", "foot").setAttribute("role", "status"); { const o = put("p", "cmpTgdWarn", "foot"); o.style.color = "var(--ma5)"; o.hidden = true; }
      put("div", "cmpTgdPic"); const t = make("table"); t.id = "cmpTgdTable"; put("div", "cmpTgdWrap", "tbl").appendChild(t); put("div", "cmpTgdLast"); { const o = put("button", "cmpTgdMine", "wbtn"); o.type = "button"; o.textContent = "함께 내린 날, 내 보유로 보기"; o.style.alignSelf = "flex-start"; o.hidden = true; } put("p", "cmpTgdFoot", "foot");
      b.addEventListener("click", e => { const x = e.target.closest("button"); if (!x) return; const D = x.dataset;
        if (D.tgdn) { S.n = +D.tgdn; paint(); } else if (D.tgds) { const k = D.tgds; if (k === "order") { S.key = k; S.dir = 1; } else if (S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-tgds="' + k + '"]'); if (f) f.focus({ preventScroll: true }); } else if (D.tgdo) openChart(D.tgdo); });
    }
    const a = ["cmpAvxBox", "cmpTrlBox", "cmpFlpBox", "cmpMpcBox", "cmpDgrBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 최근 20거래일: 가운데 줄 위 = 오른 종목 수, 아래 = 내린 종목 수. 거의 모두 내린 날 · 오른 날은 진하게
  function pic(to, C) {
    const A = C.days.slice(-20), m = C.used.length, W = 340, H = 112, mid = H / 2, step = W / A.length, w = step * 0.66, one = (mid - 4) / m, s = document.createElementNS(NS, "svg");
    const el = at => { const o = document.createElementNS(NS, at.r ? "rect" : "line"); delete at.r; Object.keys(at).forEach(k => o.setAttribute(k, at[k])); s.appendChild(o); };
    s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("role", "img"); s.setAttribute("aria-label", "최근 " + A.length + "거래일에 오른 종목 수와 내린 종목 수. 거의 모두 내린 날 " + A.filter(x => x.z === "dn").length + "일, 거의 모두 오른 날 " + A.filter(x => x.z === "up").length + "일");
    A.forEach((x, i) => { const at = i * step + (step - w) / 2; if (x.up) el({ r: 1, x: at.toFixed(1), y: (mid - 1 - x.up * one).toFixed(1), width: w.toFixed(1), height: (x.up * one).toFixed(1), rx: 1.5, fill: "var(--up)", opacity: x.z === "up" ? 1 : 0.4 }); if (x.dn) el({ r: 1, x: at.toFixed(1), y: mid + 1, width: w.toFixed(1), height: (x.dn * one).toFixed(1), rx: 1.5, fill: "var(--down)", opacity: x.z === "dn" ? 1 : 0.4 }); });
    el({ x1: 0, x2: W, y1: mid, y2: mid, stroke: "var(--line)", "stroke-width": 1 }); to.appendChild(make("p", "최근 " + A.length + "거래일 — 위: 오른 종목 수, 아래: 내린 종목 수", "tgh")); to.appendChild(s);
    const g = to.appendChild(make("div")); g.appendChild(make("span", ymd(A[0].d))); g.appendChild(make("span", "진한 막대 = 거의 모두")); g.appendChild(make("span", ymd(A[A.length - 1].d)));
  }
  // 표 내보내기(cmpexport.js "tgd")에 화면의 줄을 그대로 넘긴다. base 는 내보내기 쪽에서 "이어 붙인 날"의 이름이라 fell 로 바꿔 넘긴다
  const give = C => { try { if (typeof cmpExpGive === "function") cmpExpGive("tgd", !C ? { rows: [] } : { scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : HEADS.find(h => h[0] === S.key)[1] + (S.dir < 0 ? " 높은 순" : " 낮은 순"), rows: tgdSort(C.rows, S.key, S.dir).map(r => ({ sym: r.sym, date: C.days[C.days.length - 1].d, k: r.k, dn: r.dn, up: r.up, med: r.med, fell: r.base })), tgd: { C, no: tgdNeed(C.used.length - 1), few: TGD_FEW } }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 */ } };
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof bdzRows !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    const t = $id("cmpTgdTable"), sum = $id("cmpTgdSum"), warn = $id("cmpTgdWarn"), wrap = $id("cmpTgdWrap"), foot = $id("cmpTgdFoot"), p = $id("cmpTgdPic"), last = $id("cmpTgdLast");
    document.querySelectorAll("#cmpTgdBox [data-tgdn]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.tgdn === S.n))); [t, foot, p, last, warn].forEach(x => { x.textContent = ""; }); warn.hidden = true; wrap.hidden = true;
    { const H = typeof window.htgPaint === "function" && typeof window.hsmGet === "function" ? window.hsmGet() : null; $id("cmpTgdMine").hidden = !(H && H.rows.length); }   // 보유를 적은 때만. 누르면 holdrisk.js 가 연다
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const map = {}; syms.forEach(s => { map[s] = bdzRows(books[s].rows); }); const C = tgdCalc(map, syms, S.n);
    if (C.short.length) { warn.hidden = false; warn.textContent = "저장 일봉이 지난 " + S.n + "거래일을 다 채우지 못해 뺀 종목: " + C.short.join("·") + "."; }
    if (!C.ok) { give(null); sum.textContent = "이 기간을 다 채운 종목이 " + TGD_LEAST + "개 이상이어야 셀 수 있습니다(지금 " + C.used.length + "개)."; return; }
    const m = C.used.length, E = C.days[C.days.length - 1], x1 = v => (v < 0.05 ? "0.1일 미만" : v.toFixed(1) + "일");
    sum.textContent = C.n + "거래일 중 " + C.cnt.dn + "일(" + r0(C.cnt.dn / C.n) + ")은 " + m + "개 가운데 " + C.need + "개 이상이 함께 내렸습니다. 서로 관계없이 움직였다면 약 " + x1(C.exp.dn) + ". 함께 오른 날은 " + C.cnt.up + "일(" + r0(C.cnt.up / C.n) + "), 관계없었다면 약 " + x1(C.exp.up) + ". 마지막 날(" + md(E.d) + ")은 " + E.up + "개 오름 · " + E.dn + "개 내림.";
    pic(p, C); wrap.hidden = false; t.setAttribute("aria-label", "나머지 종목이 거의 모두 내린 날, 종목마다 함께 내린 횟수와 보통 등락");
    const hr = make("tr"); HEADS.forEach(([k, n]) => { const th = make("th"), on = S.key === k && k !== "order", bt = make("button", n + (on ? (S.dir > 0 ? " ▲" : " ▼") : "")); th.scope = "col"; bt.type = "button"; bt.dataset.tgds = k; bt.setAttribute("aria-label", k === "order" ? "내 순서로 되돌리기" : n + " 순으로 줄 세우기"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending"); th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    tgdSort(C.rows, S.key, S.dir).forEach(r => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"), dot = make("i"); th.scope = "row"; go.type = "button"; go.dataset.tgdo = r.sym; dot.style.background = cmpColor(r.sym); go.appendChild(dot); go.appendChild(document.createTextNode(r.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      const a = make("td", null, "num"); a.appendChild(make("span", r.k ? r0(r.dn / r.k) : "–")); a.appendChild(make("small", r.k + "일 중 " + r.dn + "일")); if (r.k && r.k < TGD_FEW) a.appendChild(make("small", "표본 부족", "tgf")); tr.appendChild(a);
      const c = make("td", null, "num"); c.appendChild(make("span", r.med == null ? "–" : pct(r.med), r.med == null ? "" : tone(r.med))); c.appendChild(make("small", "오른 날 " + r.up + "일")); tr.appendChild(c); tr.appendChild(make("td", r0(r.base), "num"));
    });
    const L = C.days.filter(x => x.z === "dn").slice(-5).reverse(); last.appendChild(make("p", "최근 거의 모두 내린 날", "tgh")); if (!L.length) last.appendChild(make("p", "이 기간에는 없었습니다."));
    L.forEach(x => { const q = last.appendChild(make("p")); q.appendChild(make("b", ymd(x.d))); q.appendChild(document.createTextNode(" · " + m + "개 중 " + x.dn + "개 내림 · 가운데 값 " + pct(x.med) + (x.rose.length ? " · 오른 종목 " + x.rose.join("·") : " · 오른 종목 없음"))); });
    foot.textContent = "함께 내림 = 그 종목을 뺀 나머지 " + (m - 1) + "개 중 " + tgdNeed(m - 1) + "개 이상(5분의 4)이 내린 날에 이 종목도 내린 비율. 그런 날 보통 = 그날들 등락률의 가운데 값. 모든 날 내림 = 이 기간 전체에서 내린 날의 비율이라, 왼쪽 값이 이것보다 많이 높을수록 다른 종목과 함께 내린 것입니다. "
      + "\"서로 관계없이 움직였다면\"은 종목마다 내린 날의 비율만 그대로 두고 셈한 견줌 값입니다. ETF(QQQ·SOXL 등)는 다른 관심종목을 담고 있어 함께 움직이는 것이 당연하고, 비슷한 업종이 많을수록 함께 내린 날이 늘어납니다. 어느 종목을 넣느냐에 따라 값이 달라집니다. "
      + "저장된 확정 종가(분할 조정, 배당 미반영)의 하루 등락만 썼고 지금 가격은 넣지 않았습니다. 지난 기록이며 앞으로도 그렇다는 뜻이 아닙니다. 머리글을 누르면 줄을 세웁니다(좋고 나쁨의 순위가 아님). 종목 이름을 누르면 차트 탭이 열립니다. 예측이나 매수·매도 추천이 아닙니다.";
    give(C);
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
