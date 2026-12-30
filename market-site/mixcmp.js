// mixcmp.js — 비교 탭 "섞어 담았다면" 칸 (2026-12-22 개발 작업).
// 관심종목마다 몫(0~10)을 정하면, 기간 첫날 종가에 그 비중으로 한 번에 사서 마지막 날까지 그대로 들고 있었을 때(중간에 다시 맞추지 않음)의
// 전체 등락 · 최대 낙폭 · 연환산 변동성, 종목마다 보탠 몫(%p), 하나씩 담았을 때 낙폭의 비중 평균, 같은 날 산 QQQ 를 저장 일봉으로 셈한다.
// 지난 기록의 계산일 뿐 — 비중을 권하거나 찾아 주지 않고, 확률·예측·점수·매수·매도 판단을 만들지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 최대 낙폭·변동성은 compare.js 의 cmpDrawdown(낙폭 표와 같은 계산). holdcmp.js 다음에 불러온다. mxcParse·mxcStep·mxcCalc 는 node 로 테스트할 수 있다.
const MXC_KEY = "cmp-mix-w", MXC_NKEY = "cmp-mix-n", MXC_BASE = "QQQ", MXC_MAX = 10, MXC_NS = [["3개월", 63], ["6개월", 126], ["1년", 252]];
// 저장된 글자 → {종목: 0~10 정수}. 저장한 적이 없거나 못 읽으면 null(= 모두 1몫)
function mxcParse(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) { return null; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const out = {}; Object.keys(j).forEach(k => { if (Number.isInteger(j[k]) && j[k] >= 0 && j[k] <= MXC_MAX) out[k] = j[k]; });
  return Object.keys(out).length ? out : null;
}
// 고른 적이 없으면 모두 1몫. 고른 뒤 관심종목에 새로 들어온 종목은 0몫(정해 둔 비중을 몰래 바꾸지 않는다)
const mxcOf = (w, sym) => (w ? w[sym] || 0 : 1);
const mxcStep = (v, by) => Math.max(0, Math.min(MXC_MAX, v + by));
// items = [{sym, w, rows}], n = 거래일 수, dd = cmpDrawdown. 일봉이 n+1 개보다 짧은 종목은 빼고(short) 나머지로 비중을 다시 셈한다
function mxcCalc(items, n, baseRows, dd) {
  const clean = rows => (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0);
  const on = items.filter(x => x.w > 0).map(x => ({ sym: x.sym, w: x.w, R: clean(x.rows) }));
  const short = on.filter(x => x.R.length < n + 1).map(x => x.sym), L = on.filter(x => x.R.length >= n + 1);
  if (!L.length) return { ok: false, why: on.length ? "short" : "none", short };
  L.forEach(x => { x.at = new Map(x.R.map(r => [r.d, r.c])); });
  const D = L[0].R.map(r => r.d).filter(d => L.every(x => x.at.has(d))).slice(-(n + 1));   // 고른 종목이 모두 가진 날만
  if (D.length < n + 1) return { ok: false, why: "dates", short };
  const tot = L.reduce((a, x) => a + x.w, 0), a = D[0], z = D[n];
  const val = D.map(d => ({ d, c: L.reduce((s, x) => s + x.w / tot * x.at.get(d) / x.at.get(a), 0) * 100 })), M = dd(val, 0);
  const each = L.map(x => { const w0 = x.w / tot, g = x.at.get(z) / x.at.get(a), one = dd(D.map(d => ({ d, c: x.at.get(d) })), 0);
    return { sym: x.sym, w0: w0 * 100, w1: w0 * g / (val[n].c / 100) * 100, r: (g - 1) * 100, mdd: one.mdd ? one.mdd.pct : 0, vol: one.vol, add: w0 * (g - 1) * 100 }; });
  const out = { ok: true, n, from: a, to: z, short, val, each, r: val[n].c - 100, mdd: M.mdd, vol: M.vol, mddAvg: each.reduce((s, x) => s + x.w0 / 100 * x.mdd, 0), volAvg: each.reduce((s, x) => s + x.w0 / 100 * x.vol, 0), base: null };
  const B = new Map(clean(baseRows).map(r => [r.d, r.c]));
  if (B.size && D.every(d => B.has(d))) { const v = D.map(d => ({ d, c: B.get(d) / B.get(a) * 100 })), q = dd(v, 0); out.base = { val: v, r: v[n].c - 100, mdd: q.mdd ? q.mdd.pct : 0, vol: q.vol }; }
  return out;
}
// 2026-12-30 21:10 개발 작업: 표 내보내기(cmpexport.js kind "mxc")에 넘길 줄 — mxcCalc 결과에서 값만 옮긴다(새 계산 없음).
// w = 정한 몫, on = 몫이 1 이상, short = 일봉이 짧아 빠짐, ok = 섞은 셈에 들어감
function mxcPack(sym, w, C) {
  const x = C && C.ok ? C.each.find(k => k.sym === sym) : null;
  return { sym, w, on: w > 0, short: !!(C && C.short && C.short.includes(sym)), ok: !!x, w0: x ? x.w0 : null, w1: x ? x.w1 : null, r: x ? x.r : null, mdd: x ? x.mdd : null, vol: x ? x.vol : null, add: x ? x.add : null };
}
if (typeof module !== "undefined") module.exports = { mxcParse, mxcOf, mxcStep, mxcCalc, mxcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { w: null, n: 252 };
  try { S.w = mxcParse(localStorage.getItem(MXC_KEY)); const v = +localStorage.getItem(MXC_NKEY); if (MXC_NS.some(x => x[1] === v)) S.n = v; } catch (e) { /* 모두 1몫·1년 */ }
  const save = () => { try { if (S.w) localStorage.setItem(MXC_KEY, JSON.stringify(S.w)); localStorage.setItem(MXC_NKEY, String(S.n)); } catch (e) { /* 기억 못 해도 동작 */ } };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const num = (v, unit) => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + unit, pct = v => num(v, "%"), tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const symsNow = () => cmpScopeSyms(order, cmp.picked, "all", s => books[s] && books[s].rows);
  function setAll(v) { S.w = {}; symsNow().forEach(s => { S.w[s] = v; }); }
  function box() {
    let b = $id("cmpMixBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpMixBox"; b.setAttribute("aria-label", "섞어 담았다면");
      const st = make("style"), T = "#cmpMixTable";
      st.textContent = "#cmpMixBox{display:flex;flex-direction:column;gap:10px}#cmpMixBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpMixN{align-self:flex-start}#cmpMixN button{min-height:36px}#cmpMixSet{display:flex;flex-wrap:wrap;gap:8px}"
        + "#cmpMixPic{background:var(--panel);border-radius:16px;padding:12px}#cmpMixPic svg{display:block;width:100%;height:130px}#cmpMixPic p{margin:0 0 6px;font-size:12px;color:var(--soft);display:flex;flex-wrap:wrap;gap:2px 14px}#cmpMixPic i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}#cmpMixPic div{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:4px}"
        + "#cmpMixStat{margin:0}#cmpMixStat[hidden],#cmpMixPic[hidden]{display:none}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:9px 6px 9px 0;font-size:11.5px;color:var(--soft);line-height:1.3;vertical-align:bottom;white-space:normal;word-break:keep-all}" + T + " thead th small," + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
        + T + " thead th:first-child{width:20%;padding-left:12px}" + T + " thead th:nth-child(2){width:31%;text-align:center}" + T + " tbody th{vertical-align:middle}" + T + " tbody th .go{padding:12px 2px 12px 12px}" + T + " td{padding:5px 8px 5px 0;font-size:12.5px}" + T + " tr.mxoff .num{color:var(--muted)}"
        + T + " .mxst{display:flex;align-items:center;justify-content:center;gap:0}" + T + " .mxst button{flex:0 0 40px;padding:0;height:40px;border:1px solid var(--line);border-radius:10px;font-size:17px;color:var(--ink)}" + T + " .mxst button:disabled{opacity:.35;cursor:default}" + T + " .mxst b{min-width:20px;text-align:center;font-size:14px;font-weight:600}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child{padding-left:8px}" + T + " td{padding-right:5px;font-size:11.5px}" + T + " thead th:nth-child(2){width:33%}}";
      b.appendChild(st);
      b.appendChild(make("h2", "섞어 담았다면 (지난 기간)", "dsh"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      const seg = put("div", "cmpMixN", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "들고 있은 기간");
      MXC_NS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.mxn = String(n); seg.appendChild(x); });
      put("p", "cmpMixSum", "foot").setAttribute("role", "status");
      put("dl", "cmpMixStat", "stats"); put("div", "cmpMixPic");
      const set = put("div", "cmpMixSet"); [["모두 1몫", 1], ["모두 0몫", 0]].forEach(([t, v]) => { const x = make("button", t, "wbtn"); x.type = "button"; x.dataset.mxall = String(v); set.appendChild(x); });
      const t = make("table"); t.id = "cmpMixTable"; t.setAttribute("aria-label", "종목마다 몫과 보탠 등락"); put("div", "cmpMixWrap", "tbl").appendChild(t);
      put("p", "cmpMixFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-mxn]"), a = e.target.closest("button[data-mxall]"), s = e.target.closest("button[data-mxs]"), o = e.target.closest("button[data-mxo]");
        if (n) { S.n = +n.dataset.mxn; save(); paint(); }
        else if (a) { setAll(+a.dataset.mxall); save(); paint(); }
        else if (s) { const y = s.dataset.mxs, by = +s.dataset.by, W = {}; symsNow().forEach(k => { W[k] = mxcOf(S.w, k); }); W[y] = mxcStep(W[y], by); S.w = Object.assign({}, S.w, W); save(); paint();
          const f = [...b.querySelectorAll("button[data-mxs]")].filter(x => x.dataset.mxs === y), g = f.find(x => +x.dataset.by === by && !x.disabled) || f.find(x => !x.disabled); if (g) g.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.mxo);
      });
    }
    const a = ["cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 첫날 = 0%. 섞은 것은 굵은 흰 선, QQQ 는 점선
  function picture(to, C) {
    to.textContent = "";
    const W = 320, H = 130, NS = "http://www.w3.org/2000/svg", all = C.val.concat(C.base ? C.base.val : []).map(x => x.c - 100), lo = Math.min(0, ...all), hi = Math.max(0, ...all), y = v => 5 + (hi - v) / (hi - lo || 1) * (H - 10);
    const cap = make("p"), leg = (c, t) => { const s = make("span"), i = make("i"); i.style.background = c; s.appendChild(i); s.appendChild(document.createTextNode(t)); cap.appendChild(s); };
    leg("var(--ink)", "섞은 것 " + pct(C.r)); if (C.base) leg("var(--ma20)", MXC_BASE + " " + pct(C.base.r) + " (점선)"); to.appendChild(cap);
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); e.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "첫날을 0%로 놓은 등락 선. 가장 낮은 값 " + pct(lo) + ", 가장 높은 값 " + pct(hi));
    const path = v => v.map((x, i) => (i ? "L" : "M") + (i / (v.length - 1) * W).toFixed(2) + " " + y(x.c - 100).toFixed(2)).join("");
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--line)", "stroke-width": 1 });
    if (C.base) put("path", { d: path(C.base.val), fill: "none", stroke: "var(--ma20)", "stroke-width": 1.5, "stroke-dasharray": "4 3" });
    put("path", { d: path(C.val), fill: "none", stroke: "var(--ink)", "stroke-width": 2 }); to.appendChild(svg);
    const en = make("div", null, "num"); en.appendChild(make("span", ymd(C.from) + " = 0%")); en.appendChild(make("span", ymd(C.to))); to.appendChild(en);
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    document.querySelectorAll("#cmpMixN button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.mxn === S.n)));
    const syms = symsNow(), lab = MXC_NS.find(x => x[1] === S.n)[0], sum = $id("cmpMixSum"), stat = $id("cmpMixStat"), pic = $id("cmpMixPic"), t = $id("cmpMixTable"), foot = $id("cmpMixFoot");
    const C = mxcCalc(syms.map(s => ({ sym: s, w: mxcOf(S.w, s), rows: books[s].rows })), S.n, books[MXC_BASE] && books[MXC_BASE].rows, cmpDrawdown);
    document.querySelectorAll("#cmpMixSet button").forEach(x => { x.disabled = syms.every(s => mxcOf(S.w, s) === +x.dataset.mxall); });
    const cut = C.short.length ? " 저장 일봉이 짧은 " + C.short.join("·") + " 은(는) 빼고 셈." : "";
    stat.textContent = ""; stat.hidden = pic.hidden = !C.ok;
    if (!C.ok) sum.textContent = C.why === "none" ? "몫을 준 종목이 없습니다. 아래에서 ＋ 를 눌러 섞을 종목을 정하세요." : C.why === "short" ? "저장 일봉이 " + lab + "보다 짧아 셀 수 없습니다. 더 짧은 기간을 누르거나 다른 종목에 몫을 주세요." : "고른 종목이 함께 가진 날이 모자라 셀 수 없습니다.";
    else {
      const dd = C.mdd ? C.mdd.pct : 0;
      sum.textContent = C.each.length + "개를 섞어 " + lab + " 들고 있었다면 " + pct(C.r) + ", 도중 최대 낙폭 " + pct(dd) + "." + (C.base ? " 같은 기간 " + MXC_BASE + "는 " + pct(C.base.r) + ", 낙폭 " + pct(C.base.mdd) + "." : "") + cut;
      const row = (k, v, c) => { const d = make("div"); d.appendChild(make("dt", k)); d.appendChild(make("dd", v, "num " + (c || ""))); stat.appendChild(d); };
      row("섞은 최대 낙폭", pct(dd), tone(dd)); row("종목별 낙폭 평균", pct(C.mddAvg), tone(C.mddAvg)); row("섞은 변동성", C.vol.toFixed(1) + "%"); row("종목별 변동성 평균", C.volAvg.toFixed(1) + "%");
      picture(pic, C);
    }
    t.textContent = ""; const hr = make("tr");
    [["종목", ""], ["몫", "0~" + MXC_MAX], ["비중", "처음 → 끝"], ["혼자", "등락 · 낙폭"], ["보탠 몫", "%p"]].forEach(c => { const th = make("th", c[0]); th.scope = "col"; if (c[1]) th.appendChild(make("small", c[1])); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    syms.forEach(s => {
      const w = mxcOf(S.w, s), x = C.ok ? C.each.find(k => k.sym === s) : null, tr = make("tr", null, x ? "" : "mxoff"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.mxo = s;
      const dot = make("i"); dot.style.background = cmpColor(s); go.appendChild(dot); go.appendChild(document.createTextNode(s)); th.appendChild(go); tr.appendChild(th);
      const td = make("td"), st = make("div", null, "mxst"), bt = (txt, by, off, name) => { const z = make("button", txt); z.type = "button"; z.dataset.mxs = s; z.dataset.by = String(by); z.disabled = off; z.setAttribute("aria-label", s + " 몫 " + name); st.appendChild(z); };
      bt("\u2212", -1, w <= 0, "줄이기"); st.appendChild(make("b", String(w), "num")); bt("+", 1, w >= MXC_MAX, "늘리기"); td.appendChild(st); tr.appendChild(td);
      const cell = (v, small, c) => { const d = make("td", v, "num " + (c || "")); if (small) d.appendChild(make("small", small)); tr.appendChild(d); };
      if (x) { cell(x.w0.toFixed(0) + "%", "→ " + x.w1.toFixed(0) + "%"); cell(pct(x.r), pct(x.mdd), tone(x.r)); cell(num(x.add, ""), "", tone(x.add)); }
      else { cell("–", w > 0 ? "일봉 짧음" : ""); cell("–"); cell("–"); }
      tb.appendChild(tr);
    });
    foot.textContent = "몫 = 처음 산 돈을 나누는 비율(예: 2몫과 1몫이면 67%와 33%). 기간 첫날 종가에 한 번에 사서 다시 맞추지 않고 그대로 들고 있었다고 놓은 값이라, 많이 오른 종목은 끝 비중이 커집니다. "
      + "보탠 몫 = 처음 비중 × 그 종목 등락이며 모두 더하면 섞은 등락이 됩니다. 최대 낙폭 = 기간 안 가장 높았던 종가에서 가장 깊이 내려간 폭, 변동성 = 하루 등락의 흔들림을 1년으로 바꾼 값(위 \"낙폭·변동성\" 표와 같은 계산). "
      + "종목별 평균 = 한 종목씩 따로 담았을 때 값을 처음 비중으로 평균한 것으로, 서로 다른 날 움직이면 섞은 값이 이보다 작아지고, 크게 오른 한 종목의 비중이 커지면 섞은 낙폭이 오히려 더 깊을 수도 있습니다. "
      + "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)" + (C.ok ? " " + ymd(C.from) + " → " + ymd(C.to) + "(" + C.n + "거래일)" : "") + ". 수수료·환율·세금은 넣지 않았습니다. 지금 관심종목은 이미 알려진 결과를 보고 고른 것일 수 있어 지난 등락이 좋게 보이기 쉽습니다. "
      + "정한 몫은 이 기기에만 기억합니다. 지난 기록의 계산일 뿐 비중을 권하는 것이 아니며 매수·매도 추천이 아닙니다.";
    give({ scope: "관심종목", sort: "내 순서", rows: syms.map(s => mxcPack(s, mxcOf(S.w, s), C)),
      mxc: { n: S.n, spanName: lab, ok: C.ok, why: C.ok ? "" : C.why, short: C.short.slice(), from: C.ok ? C.from : null, to: C.ok ? C.to : null, r: C.ok ? C.r : null,
        mdd: C.ok && C.mdd ? { pct: C.mdd.pct, peakD: C.mdd.peakD, troughD: C.mdd.troughD, rec: C.mdd.rec } : null, vol: C.ok ? C.vol : null, mddAvg: C.ok ? C.mddAvg : null, volAvg: C.ok ? C.volAvg : null,
        base: C.ok && C.base ? { sym: MXC_BASE, r: C.base.r, mdd: C.base.mdd, vol: C.base.vol } : null, saved: !!S.w, sum: sum.textContent } });
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("mxc", info); } catch (e) { /* 내보내기만 못 함 */ } };   // 2026-12-30 21:10: 표 내보내기
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 칸이 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  addEventListener("storage", e => { if (e.key !== MXC_KEY) return; try { S.w = mxcParse(localStorage.getItem(MXC_KEY)); } catch (x) { return; } later(); });   // 되살리기(mybackup.js)·다른 창에서 바뀐 몫을 다시 읽는다
})();
