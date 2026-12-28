// krwview.js — 차트 탭 "원화로 보면" 칸 (2026-12-22 개발 작업).
// 달러로 거래되는 종목의 기간 등락률을 "주가 몫"과 "환율 몫"으로 나누고, 원화로 샀을 때의 등락률·최대 낙폭을 견준다.
// 원화 등락률 = (1 + 주가 등락률)(1 + 환율 변화) − 1  (렌즈 탭 l2Fx 와 같은 식)
// 환율은 data/usdkrw.json(저장본). "지금 환율 받기"를 누를 때만 Twelve Data get_time_series 를 한 번 불러 빠진 날과 지금 환율을 더한다(이 기기에만 저장, 10분 안에는 다시 안 부름).
// 지난 기록과 셈일 뿐이다 — 환율·주가 예측, 환전 시점·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// earnmove.js 다음에 불러온다. krwAlign·krwSplit·krwMdd·krwMerge 는 node 로 테스트할 수 있다.
const KRW_SPANS = [["1개월", 22], ["3개월", 63], ["6개월", 126], ["1년", 252]];   // 거래일 수(glance.js·compare.js 와 같은 22·63·252)
const KRW_GAP = 4, KRW_KEEP = 10 * 60000, KRW_NOW = 6 * 3600000;
// 확정 일봉마다 같은 날(없으면 앞의 4일 안) 환율을 붙인다 → [{d, c, f}] (오래된 날이 앞). 못 붙인 날은 뺀다
function krwAlign(rows, fx) {
  const F = (Array.isArray(fx) ? fx : []).filter(x => x && x[1] > 0), out = []; let j = -1;
  (Array.isArray(rows) ? rows : []).forEach(r => {
    if (!r || r.live || !(r.c > 0)) return;
    while (j + 1 < F.length && F[j + 1][0] <= r.d) j++;
    if (j >= 0 && (Date.parse(r.d) - Date.parse(F[j][0])) / 86400000 <= KRW_GAP) out.push({ d: r.d, c: r.c, f: F[j][1] });
  });
  return out;
}
// 마지막 날과 n 거래일 전을 견준다. 자료가 모자라면 null
function krwSplit(list, n) {
  const L = list.length - 1; if (L < n || n < 1) return null;
  const a = list[L - n], b = list[L], s = b.c / a.c - 1, f = b.f / a.f - 1;
  return { from: a.d, to: b.d, stock: s * 100, fx: f * 100, krw: ((1 + s) * (1 + f) - 1) * 100, f0: a.f, f1: b.f };
}
// 종가 기준 최대 낙폭(%, 0 이하)
function krwMdd(v) { let hi = -Infinity, m = 0; v.forEach(x => { if (x > hi) hi = x; m = Math.min(m, x / hi - 1); }); return m * 100; }
// 저장본 뒤에 새로 받은 날을 붙인다. 겹치는 날이 있고 그 차이가 모두 0.5% 안일 때만(아니면 저장본 그대로). 주말과 today(아직 안 끝난 날) 이후는 뺀다
function krwMerge(saved, got, today) {
  const at = new Map(saved.map(x => [x[0], x[1]])), same = got.filter(x => at.has(x[0]));
  if (!same.length || same.some(x => Math.abs(x[1] / at.get(x[0]) - 1) > 0.005)) return saved;
  const last = saved[saved.length - 1][0], wk = d => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w > 0 && w < 6; };
  return saved.concat(got.filter(x => x[0] > last && x[0] < today && wk(x[0])).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}
if (typeof module !== "undefined") module.exports = { krwAlign, krwSplit, krwMdd, krwMerge };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const TD = "Twelve Data", K = { state: "idle", data: null, got: null, busy: false, msg: "" }, KEY = "krw-fx";
  let span = 252; try { const v = +localStorage.getItem("krw-n"); if (KRW_SPANS.some(x => x[1] === v)) span = v; } catch (e) {}
  const okGot = g => g && g.at > 0 && g.now > 0 && typeof g.day === "string" && Array.isArray(g.rows) && g.rows.every(x => Array.isArray(x) && typeof x[0] === "string" && x[1] > 0);
  try { const g = JSON.parse(localStorage.getItem(KEY)); if (okGot(g)) K.got = g; } catch (e) {}
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (v < 0 ? "down" : v > 0 ? "up" : "");
  const won = v => Math.round(v).toLocaleString("en-US") + "원", rate = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "원", usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ymd = d => d.slice(2).replace(/-/g, "/"), when = ms => { const k = new Date(ms + 9 * 3600000).toISOString(); return k.slice(5, 10).replace("-", "/") + " " + k.slice(11, 16); };
  const nowOf = sym => { try { const g = typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; return g && g.price > 0 && Date.now() - g.at <= KRW_NOW ? g : null; } catch (e) { return null; } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  // 비교 탭 표(krwcmp.js)도 한 번 받은 환율 파일과, 버튼으로 받아 둔 날을 같이 쓴다. 실패하면 다음에 다시 받는다
  let file = null;
  window.krwFxFile = () => file || (file = (async () => { const r = await fetch("data/usdkrw.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !Array.isArray(j.rows) || !j.rows.length) throw new Error("모양"); return j; })().catch(e => { file = null; throw e; }));
  window.krwFxRows = j => (K.got ? krwMerge(j.rows, K.got.rows, K.got.day) : j.rows);
  async function load() {
    K.state = "loading";
    try { K.data = await window.krwFxFile(); K.state = "ok"; }
    catch (e) { K.state = "failed"; }
    paint();
  }
  async function ask() {
    if (K.busy) return;
    if (K.got && Date.now() - K.got.at < KRW_KEEP) { K.msg = "10분 안에 받은 값이라 다시 부르지 않았습니다."; paint(); return; }
    K.busy = true; K.msg = ""; paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { K.msg = typeof connNone === "function" ? connNone(TD, "지금 환율을 받습니다") : "Claude 앱에서 이 화면을 열면 지금 환율을 받습니다."; return; }
      const r = await mcp.callTool(TD, "get_time_series", { symbol: "USD/KRW", interval: "1day", outputsize: 120 });
      try { const day = new Date().toISOString().slice(0, 10); let c = JSON.parse(localStorage.getItem("rt-calls")); if (!c || c.day !== day) c = { day, n: 0 }; c.n++; localStorage.setItem("rt-calls", JSON.stringify(c)); } catch (e) {}
      const raw = r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload : r && r.payload !== undefined ? r.payload : r;
      const g = typeof l2FxParse === "function" ? l2FxParse(raw) : {};
      if (!g.rows) { K.msg = typeof connBad === "function" ? connBad(TD, raw, { what: "원달러 환율", again: "버튼을 누르면" }) : "환율을 받았지만 읽지 못했습니다."; return; }
      const L = g.rows.map(x => [x.d, x.c]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), last = L[L.length - 1];
      K.got = { at: Date.now(), now: last[1], day: last[0], rows: L };
      try { localStorage.setItem(KEY, JSON.stringify(K.got)); } catch (e) {}
    } catch (e) { K.msg = typeof connWhy === "function" ? connWhy(TD, e, { again: "버튼을 다시 누르면" }) : "환율을 받지 못했습니다. 잠시 뒤 다시 눌러 주세요."; }
    finally { K.busy = false; paint(); }
  }
  // 고른 기간의 두 선(시작 = 0%): 파랑 = 주가(달러), 노랑 = 원화 기준
  function picture(list) {
    const W = 320, H = 132, P = 6, NS = "http://www.w3.org/2000/svg", a = list[0], u = list.map(x => (x.c / a.c - 1) * 100), k = list.map(x => (x.c * x.f / a.c / a.f - 1) * 100);
    const lo = Math.min(0, ...u, ...k), hi = Math.max(0, ...u, ...k), y = v => P + (hi - v) / (hi - lo || 1) * (H - 2 * P), x = i => i / (list.length - 1) * W;
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(n => e.setAttribute(n, o[n])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "주가(달러)와 원화 기준 등락률 선 그림. 값은 위 표와 같습니다");
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--muted)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    [[u, "var(--ma20)"], [k, "var(--ma5)"]].forEach(([v, c]) => put("polyline", { points: v.map((q, i) => x(i).toFixed(1) + "," + y(q).toFixed(1)).join(" "), fill: "none", stroke: c, "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }));
    return svg;
  }
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartKrw{align-items:stretch}#chartKrw .wbtn{align-self:flex-start}#chartKrw .kwbig{font-size:15px;color:var(--ink);font-weight:500}#chartKrw table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:4px 0}"
      + "#chartKrw th,#chartKrw td{padding:0 2px;height:40px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;white-space:nowrap}#chartKrw thead th{height:32px;font-size:12px;color:var(--soft)}#chartKrw th:first-child{text-align:left;width:25%}#chartKrw td:last-child{font-weight:600}"
      + "#chartKrw tbody th button{min-height:36px;width:100%;padding:0 10px;text-align:left;border:1px solid var(--line);border-radius:999px;font-size:13px}#chartKrw tbody th button[aria-pressed=\"true\"]{background:var(--ink);color:var(--bg);font-weight:600}#chartKrw tbody th button:disabled{color:var(--muted);cursor:default}"
      + "#chartKrw svg{display:block;width:100%;height:132px}#chartKrw .kwl{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12.5px;color:var(--soft)}#chartKrw .kwl i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartKrw"; box.className = "cdd"; box.setAttribute("aria-label", "원화로 보면");
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-kwn]"); if (e.target.closest("#krwNow")) { ask(); return; } if (!b || b.disabled) return;
      span = +b.dataset.kwn; try { localStorage.setItem("krw-n", String(span)); } catch (x) {}
      paint(); const f = box.querySelector('[data-kwn="' + span + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  let key = ""; const keyOf = sym => { const g = nowOf(sym); return sym + "|" + (g ? g.at + "|" + g.price : ""); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartEm", "chartMv", "chartUd", "chartMon", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartKrw") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    if (K.state === "idle") { box.hidden = true; load(); return; }
    if (K.state === "loading") { box.hidden = true; return; }
    key = keyOf(sym); box.hidden = false; box.textContent = ""; add(box, "b", "원화로 보면 · " + sym);
    if (K.state === "failed") { add(box, "p", "환율 파일(data/usdkrw.json)을 읽지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    const fx = window.krwFxRows(K.data), A = krwAlign(b.rows, fx), last = A[A.length - 1], real = b.rows.filter(r => !r.live).pop();
    if (A.length < 2) { add(box, "p", "이 종목 시세와 날짜가 맞는 환율이 없어 계산할 수 없습니다.", "cddw"); return; }
    const all = KRW_SPANS.map(([name, n]) => ({ name, n, r: krwSplit(A, n) })), have = all.filter(x => x.r), cur = have.find(x => x.n === span) || have[have.length - 1];
    if (cur) {
      const r = cur.r, p = add(box, "p", cur.name + " 원화 기준 ", "kwbig"); add(p, "span", pct(r.krw), "num " + tone(r.krw));
      p.appendChild(document.createTextNode(" (주가 ")); add(p, "span", pct(r.stock), "num"); p.appendChild(document.createTextNode(", 환율 ")); add(p, "span", pct(r.fx), "num"); p.appendChild(document.createTextNode(")"));
      const d = r.krw - r.stock, small = Math.abs(d) < 0.05;
      add(box, "p", "1달러가 " + rate(r.f0) + " → " + rate(r.f1) + (small ? "으로, 환율 영향이 거의 없었습니다." : d > 0 ? "으로 올라, 원화로 산 사람의 등락률은 주가만 볼 때보다 " + d.toFixed(1) + "%p 높았습니다." : "으로 내려, 원화로 산 사람의 등락률은 주가만 볼 때보다 " + (-d).toFixed(1) + "%p 낮았습니다."));
    } else add(box, "p", "시세가 " + A.length + "거래일뿐이라 1개월 등락도 계산할 수 없습니다.", "cddw");
    const t = add(box, "table"); t.setAttribute("aria-label", "기간별 주가·환율·원화 기준 등락률"); const hr = add(add(t, "thead"), "tr"); ["기간", "주가($)", "환율", "원화 기준"].forEach(x => { add(hr, "th", x).scope = "col"; });
    const tb = add(t, "tbody");
    all.forEach(x => { const tr = add(tb, "tr"), th = add(tr, "th"), bt = add(th, "button", x.name); th.scope = "row"; bt.type = "button"; bt.dataset.kwn = String(x.n); bt.disabled = !x.r; bt.setAttribute("aria-pressed", String(!!cur && cur.n === x.n));
      ["stock", "fx", "krw"].forEach(k => add(tr, "td", x.r ? pct(x.r[k]) : "–", "num " + (x.r ? tone(x.r[k]) : ""))); });
    if (cur) {
      const S = A.slice(-(cur.n + 1)), lg = add(box, "div", null, "kwl"); [["var(--ma20)", "주가(달러)"], ["var(--ma5)", "원화 기준"]].forEach(([c, x]) => { const s = add(lg, "span"); add(s, "i").style.background = c; s.appendChild(document.createTextNode(x)); }); add(lg, "span", cur.name + ", 시작 = 0%(점선)");
      box.appendChild(picture(S));
      add(box, "p", "이 기간 최대 낙폭(종가): 달러 " + pct(krwMdd(S.map(x => x.c))).replace("+0.0", "0.0") + " · 원화 " + pct(krwMdd(S.map(x => x.c * x.f))).replace("+0.0", "0.0"));
    }
    add(box, "p", "1주 = " + won(last.c * last.f) + " (" + ymd(last.d) + " 종가 " + usd(last.c) + " × " + rate(last.f) + ")");
    if (K.got) { const g = nowOf(sym), px = g ? g.price : last.c, old = Date.now() - K.got.at > 24 * 3600000;
      add(box, "p", "받은 환율 " + rate(K.got.now) + "이면 1주 = " + won(px * K.got.now) + " (" + (g ? (g.live ? "실시간 참고 호가 " : "15분 늦은 체결가 ") : ymd(last.d) + " 종가 ") + usd(px) + ", 환율은 " + when(K.got.at) + " 한국시간에 받음)", old ? "cddw" : "cddn");
      if (old) add(box, "p", "환율을 받은 지 하루가 넘었습니다. 아래 버튼으로 다시 받을 수 있습니다.", "cddw"); }
    if (real && real.d > last.d) add(box, "p", "환율 자료가 " + ymd(fx[fx.length - 1][0]) + "까지라 " + ymd(last.d) + "까지만 계산했습니다. 아래 버튼을 누르면 빠진 날을 채웁니다.", "cddw");
    const bt = add(box, "button", K.busy ? "환율 받는 중…" : "지금 환율 받기", "wbtn"); bt.type = "button"; bt.id = "krwNow"; bt.disabled = K.busy;
    if (K.msg && typeof tpbLine === "function") box.appendChild(tpbLine("krw", K.msg, /^10분 안에/.test(K.msg) ? "" : "위 단추를 누르면 다시 받습니다")); else { const m = add(box, "p", K.msg, "cddw"); m.setAttribute("role", "status"); if (!K.msg) m.hidden = true; }   // 짧은 안내 + "까닭 보기"(topbar.js)
    add(box, "small", "원화 기준 = (1 + 주가 등락률) × (1 + 환율 변화) − 1 이라 두 값을 더한 것과 조금 다릅니다. 기간은 22·63·126·252거래일 전 종가와 견줌. 환전 수수료·세금·배당은 넣지 않았습니다. 환율: " + (K.data.source || "출처 미확인") + "(" + (K.data.collected_at_kst || "시각 미확인") + " 한국시간 저장) — 하루 마감 시각이 미국 장 마감과 몇 시간 달라 하루 단위로는 차이가 날 수 있습니다. 주가: 저장된 확정 일봉(분할 조정, 배당 미반영). 지난 기록을 셈한 것일 뿐 환율·주가 예측이나 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartKrwGo"; go.dataset.n = String(cur ? cur.n : span);   // 누르면 krwcmp.js 가 같은 기간으로 연다
  }
  window.paintChartKrw = paint;
  // 2026-12-28 10:12: 비교 탭 "원화로 보면" 표의 종목 이름을 누를 때 krwcmp.js krcGoPre 가 부른다 — 표의 기간(1 · 3 · 6개월 · 1년)으로 맞춤. 같은 값 · 목록 밖 · null · 빈 글이면 아무것도 안 함
  window.krwSetSpan = v => { if (v == null || v === "") return; const n = +v; if (!KRW_SPANS.some(x => x[1] === n) || n === span) return; span = n; try { localStorage.setItem("krw-n", String(span)); } catch (e) { /* 기억만 못 함 */ } try { paint(); } catch (e) { /* 다음에 그릴 때 맞춰짐 */ } };
  // app.js 의 render() 가 부르는 paintChartMon(earnmove.js 까지 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  // 환율을 받아 둔 동안에만, 지금 가격이 새로 오면 이 칸을 다시 그린다
  setInterval(() => { try { if (K.got && !K.busy && !document.hidden && typeof currentTab !== "undefined" && currentTab === "chart" && state.sym && books[state.sym] && keyOf(state.sym) !== key) paint(); } catch (e) {} }, 3000);
})();
