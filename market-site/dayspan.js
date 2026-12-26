// dayspan.js — 차트 탭 "날짜 골라 보기" 칸 (2026-12-22 개발 작업).
// 다른 칸은 1개월·1년처럼 정해진 기간만 본다. 여기서는 시작 날짜와 끝 날짜를 직접 고르면 그 사이의 등락(달러·원화), 나스닥 100(QQQ)과의 차이, 최고·최저 종가, 최대 낙폭,
// 크게 움직인 날, 그 사이 있었던 실적 발표·배당락, 관심종목의 같은 기간 등락을 보여 준다. 고점부터·저점부터·실적부터·올해처럼 한 번에 고르는 버튼도 있다.
// 자료: 저장 일봉(books, 분할 조정·배당 미반영), data/usdkrw.json(krwview.js), data/earn_days.json(earnmove.js), data/dividends.json. 커넥터는 부르지 않는다.
// 지난 기록일 뿐 — 예측·점수·순위·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// levview.js 다음에 불러온다. dspRows·dspAt·dspCalc·dspQuick·dspFx 는 node 로 테스트할 수 있다.
const DSP_KEY = "chart-day-span", DSP_BIG = 3, DSP_FXGAP = 4;
// 확정된 날만(실시간 줄 제외), 오래된 날이 앞
function dspRows(rows) { return (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && r.c > 0); }
// 고른 날짜에 장이 없었으면 바로 앞 거래일, 첫 기록보다 앞이면 첫날 → 번호
function dspAt(R, day) { let i = -1; while (i + 1 < R.length && R[i + 1].d <= day) i++; return Math.max(0, i); }
// 두 날짜 사이 요약. 거꾸로 골랐거나 하루도 차이가 없으면 null
function dspCalc(R, from, to) {
  if (R.length < 2) return null;
  const a = dspAt(R, from), z = dspAt(R, to); if (z <= a) return null;
  const S = R.slice(a, z + 1); let hi = S[0], lo = S[0], top = S[0], mdd = 0, mA = S[0], mB = S[0], up = 0, down = 0; const days = [];
  S.forEach((r, i) => {
    if (r.c > hi.c) hi = r; if (r.c < lo.c) lo = r;
    if (r.c > top.c) top = r; const x = (r.c / top.c - 1) * 100; if (x < mdd) { mdd = x; mA = top; mB = r; }
    if (i) { const v = (r.c / S[i - 1].c - 1) * 100; if (r.c > S[i - 1].c) up++; else if (r.c < S[i - 1].c) down++; days.push({ d: r.d, v }); }
  });
  return { S, a: S[0], z: S[S.length - 1], n: S.length - 1, pct: (S[S.length - 1].c / S[0].c - 1) * 100, hi, lo, mdd, mA, mB, up, down, big: days.sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).slice(0, DSP_BIG) };
}
// 한 번에 고르기 → [{k, name, from}] (끝은 늘 마지막 날). earn = [{d, when}]
function dspQuick(R, earn) {
  if (R.length < 2) return [];
  const last = R.length - 1, Y = R.slice(Math.max(0, last - 252)), out = []; let hi = Y[0], lo = Y[0]; Y.forEach(r => { if (r.c > hi.c) hi = r; if (r.c < lo.c) lo = r; });
  const put = (k, name, d) => { if (d < R[last].d) out.push({ k, name, from: d }); };
  if (last >= 21) put("m1", "1개월", R[last - 21].d); if (last >= 63) put("m3", "3개월", R[last - 63].d);
  const y = R[last].d.slice(0, 4), p = R.filter(r => r.d < y + "-01-01").pop(); if (p) put("ytd", "올해", p.d);
  put("hi", "1년 고점부터", hi.d); put("lo", "1년 저점부터", lo.d);
  // 장 마감 뒤 발표는 발표일 종가부터, 개장 전·장중 발표는 그 전 거래일 종가부터라야 첫 반응이 들어간다
  const E = (Array.isArray(earn) ? earn : []).filter(x => x && x.d >= R[0].d && x.d <= R[last].d).sort((m, n) => (m.d < n.d ? 1 : -1));
  // 마지막 거래일 마감 뒤 발표처럼 아직 반응이 기록되지 않은 발표는 건너뛰고 그 앞의 발표를 쓴다
  const j = E.map(x => { const i = dspAt(R, x.d); return x.when === "after" || R[i].d < x.d ? i : i - 1; }).find(i => i >= 0 && i < last);
  if (j != null) put("earn", "최근 실적부터", R[j].d);
  return out;
}
// 그날(없으면 앞의 4일 안) 환율. 없으면 null
function dspFx(L, day) { let x = null; (Array.isArray(L) ? L : []).forEach(r => { if (r && r[0] <= day && r[1] > 0) x = r; }); return x && (Date.parse(day) - Date.parse(x[0])) / 86400000 <= DSP_FXGAP ? x[1] : null; }
if (typeof module !== "undefined") module.exports = { dspRows, dspAt, dspCalc, dspQuick, dspFx };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let pick = null, shown = "", key = "", fx = null, earn = null, div = null, fxBad = false, earnBad = false, divBad = false, asked = false;
  const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
  // 저장 모양: {k} = 한 번에 고르기(날이 지나면 따라 움직임), {from, to} = 직접 고른 날짜. 종목을 바꿔도 그대로 쓴다
  try { const j = JSON.parse(localStorage.getItem(DSP_KEY)); if (j && (typeof j.k === "string" || isDay(j.from) && isDay(j.to))) pick = j; } catch (e) {}
  if (!pick) pick = { k: "m3" };
  const save = () => { try { localStorage.setItem(DSP_KEY, JSON.stringify(pick)); } catch (e) { /* 기억만 못 함 */ } };
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), md = d => d.slice(2).replace(/-/g, "/"), wk = d => "일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()];
  function load() {
    if (asked) return; asked = true; const again = () => { key = ""; try { paint(); } catch (e) {} };
    if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { fx = window.krwFxRows(j); }).catch(() => { fxBad = true; }).then(again); else fxBad = true;
    if (typeof window.emvDays === "function") window.emvDays().then(j => { earn = j.items; }).catch(() => { earnBad = true; }).then(again); else earnBad = true;
    (async () => { const r = await fetch("data/dividends.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.symbols) throw new Error("모양"); div = j; })().catch(() => { divBad = true; }).then(again);
  }
  function make() {
    const st = document.createElement("style"), B = "#chartDsp";
    st.textContent = B + "{align-items:stretch}" + B + " .dpbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .dph{margin:8px 0 0;color:var(--ink);font-weight:600}" + B + " .dpform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .dpform label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px;min-height:44px;width:100%;min-width:0;color-scheme:dark}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
      + B + " .dpq{display:flex;flex-wrap:wrap;gap:6px}" + B + " .dpq button{min-height:40px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);font-size:13px;color:var(--soft)}" + B + " .dpq button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}"
      + B + " .dpout{display:flex;flex-direction:column;gap:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px;margin:2px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted)}"
      + B + " svg{display:block;width:100%;height:130px}" + B + " .dpkey{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12px;color:var(--soft)}" + B + " .dpkey span{display:inline-flex;align-items:center;gap:5px}" + B + " .dpkey i{width:14px;height:3px;border-radius:2px}" + B + " ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--soft)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartDsp"; box.className = "cdd"; box.setAttribute("aria-label", "날짜 골라 보기");
    box.addEventListener("change", e => { if (!e.target.dataset || !e.target.dataset.dsp) return; const v = {}; box.querySelectorAll("input[data-dsp]").forEach(i => { v[i.dataset.dsp] = i.value; });
      if (!isDay(v.from) || !isDay(v.to)) { key = ""; results(box, "날짜 두 개를 모두 골라 주세요."); return; } pick = v; save(); key = ""; results(box); });
    box.addEventListener("click", e => { const b = e.target.closest("button[data-dspq]"); if (!b) return; pick = { k: b.dataset.dspq }; save(); key = ""; results(box, "", true); });
    return box;
  }
  // 칸(제목·날짜 입력)은 종목이 바뀔 때만 새로 만든다 — 날짜를 고르는 도중 1분마다 오는 가격 때문에 입력칸이 사라지지 않게
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartLev", "chartHold", "chartHil", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const sym = state.sym, box = document.getElementById("chartDsp") || make(); if (after.nextElementSibling !== box) after.after(box);
    const R = sym && books[sym] ? dspRows(books[sym].rows) : []; if (R.length < 2) { box.hidden = true; box.textContent = ""; shown = ""; return; }
    box.hidden = false; load();
    if (shown !== sym) {
      shown = sym; key = ""; box.textContent = ""; add(box, "b", "날짜 골라 보기 · " + sym); add(box, "p", "", "dpbig");
      const f = add(box, "div", null, "dpform"); [["from", "시작 날짜"], ["to", "끝 날짜"]].forEach(([k, t]) => { const i = add(add(f, "label", t), "input"); i.type = "date"; i.dataset.dsp = k; i.min = R[0].d; i.max = R[R.length - 1].d; });
      const q = add(box, "div", null, "dpq"); q.setAttribute("role", "group"); q.setAttribute("aria-label", "시작 날짜 한 번에 고르기"); const o = add(box, "div", null, "dpout"); o.setAttribute("aria-live", "polite"); add(box, "small", "", "dpfoot");
    }
    results(box);
  }
  function picture(T, Q, sym) {
    const W = 320, H = 130, NS = "http://www.w3.org/2000/svg", L = S => S.map(x => (x.c / S[0].c - 1) * 100), A = L(T.S), t0 = Date.parse(T.a.d), t1 = Date.parse(T.z.d), C = Q ? L(Q.S) : [], lo = Math.min(...A, ...C), hi = Math.max(...A, ...C), y = v => (4 + (hi - v) / (hi - lo || 1) * (H - 8)).toFixed(1);
    const svg = document.createElementNS(NS, "svg"), put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(n => e.setAttribute(n, o[n])); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", sym + (Q ? "와 QQQ" : "") + " 등락 선 그림. 가장 높을 때 " + pct(hi) + ", 가장 낮을 때 " + pct(lo));
    put("line", { x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--soft)", "stroke-width": 1, "stroke-dasharray": "3 3", "vector-effect": "non-scaling-stroke" });
    [[Q && Q.S, C, "var(--ma20)"], [T.S, A, "var(--ma5)"]].forEach(([S, v, c]) => { if (S) put("polyline", { points: S.map((r, i) => ((Date.parse(r.d) - t0) / (t1 - t0) * W).toFixed(1) + "," + y(v[i])).join(" "), fill: "none", stroke: c, "stroke-width": 1.8, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }); });
    return svg;
  }
  const same = (sym, T) => { const b = books[sym], R = b ? dspRows(b.rows) : [], x = R.length ? dspCalc(R, T.a.d, T.z.d) : null; return x && x.a.d === T.a.d && x.z.d === T.z.d ? x : null; };   // 시작·끝 날이 똑같이 있을 때만 견준다
  function results(box, warn, focus) {
    const sym = shown, R = dspRows(books[sym].rows), days = earn && earn[sym] && earn[sym].days || [], Q = dspQuick(R, days), last = R[R.length - 1].d, q = pick.k ? Q.find(x => x.k === pick.k) || Q[0] || { k: "", from: R[0].d } : null, from = q ? q.from : pick.from, to = q ? last : pick.to;
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s]) : [], k = [sym, last, R.length, R[R.length - 1].c, from, to, fx ? fx.length : fxBad, !!earn, !!div, list.join()].join("|"); if (!warn && k === key) return; key = warn ? "" : k;
    const big = box.querySelector(".dpbig"), out = box.querySelector(".dpout"), foot = box.querySelector(".dpfoot"), g = box.querySelector(".dpq"), had = focus || g.contains(document.activeElement); big.textContent = ""; out.textContent = "";
    g.textContent = ""; Q.forEach(x => { const b = add(g, "button", x.name); b.type = "button"; b.dataset.dspq = x.k; b.setAttribute("aria-pressed", String(!!q && q.k === x.k)); }); if (had && q) { const f = g.querySelector('[data-dspq="' + q.k + '"]'); if (f) f.focus({ preventScroll: true }); }
    if (!warn) box.querySelectorAll("input[data-dsp]").forEach(i => { const v = i.dataset.dsp === "from" ? from : to; if (i.value !== v) i.value = v; });
    foot.textContent = "가격: 저장된 확정 일봉 종가(" + md(R[0].d) + " ~ " + md(last) + ", 분할 조정, 배당 미반영). 장이 쉰 날을 고르면 바로 앞 거래일 종가로 셈합니다. 수수료·세금은 넣지 않았습니다. 지난 기록일 뿐 앞으로의 값이 아니며, 매수·매도 추천이 아닙니다.";
    const T = warn ? null : dspCalc(R, from, to);
    if (!T) { big.textContent = "날짜를 다시 골라 주세요"; add(out, "p", warn || (from >= to ? "끝 날짜가 시작 날짜보다 뒤여야 합니다." : "두 날짜 사이에 견줄 거래일이 없습니다. 이 종목은 " + R[0].d + "부터 " + last + "까지 볼 수 있습니다."), "cddw"); return; }
    big.appendChild(document.createTextNode(md(T.a.d) + " → " + md(T.z.d) + " ")); add(big, "span", pct(T.pct), "num " + tone(T.pct));
    const moved = []; if (T.a.d !== from) moved.push("시작 " + from + (from < R[0].d ? "은 첫 기록보다 앞이라 " : "은 장이 없어 ") + T.a.d); if (T.z.d !== to) moved.push("끝 " + to + (to > last ? "은 아직 저장된 종가가 없어 " : "은 장이 없어 ") + T.z.d);
    if (moved.length) add(out, "p", moved.join(", ") + " 종가로 셈했습니다.", "cddw");
    const f0 = dspFx(fx, T.a.d), f1 = dspFx(fx, T.z.d), won = f0 && f1 ? ((T.z.c * f1) / (T.a.c * f0) - 1) * 100 : null, N = sym !== "QQQ" ? same("QQQ", T) : null;
    add(out, "p", usd(T.a.c) + " → " + usd(T.z.c) + ", " + T.n + "거래일(달력으로 " + Math.round((Date.parse(T.z.d) - Date.parse(T.a.d)) / 86400000) + "일)." + (won != null ? " 원화로는 " + pct(won) + "(환율 " + Math.round(f0).toLocaleString("en-US") + "원 → " + Math.round(f1).toLocaleString("en-US") + "원), 100만 원어치가 약 " + Math.round(100 * (1 + won / 100)).toLocaleString("en-US") + "만 원이 된 셈입니다." : fxBad ? " 환율 자료를 읽지 못해 원화 값은 뺐습니다." : fx ? " 이 날짜의 환율이 없어 원화 값은 뺐습니다." : ""));
    out.appendChild(picture(T, N, sym)); const ky = add(out, "div", null, "dpkey"); [[sym, "--ma5"]].concat(N ? [["QQQ(나스닥 100)", "--ma20"]] : []).forEach(([n, c]) => { const s = add(ky, "span"); add(s, "i").style.background = "var(" + c + ")"; s.appendChild(document.createTextNode(n)); });
    const table = (label, heads) => { const t = add(out, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(h => { add(hr, "th", h).scope = "col"; }); return add(t, "tbody"); };
    const tb = table("이 기간 요약", ["이 기간", sym].concat(N ? ["QQQ"] : [])), row = (name, fn) => { const tr = add(tb, "tr"); add(tr, "th", name).scope = "row"; [T].concat(N ? [N] : []).forEach(x => { const [v, note, c] = fn(x), td = add(tr, "td", v, "num " + (c || "")); if (note) add(td, "small", note); }); };
    row("등락", x => [pct(x.pct), "", tone(x.pct)]);
    row("가장 높은 종가", x => [usd(x.hi.c), md(x.hi.d)]); row("가장 낮은 종가", x => [usd(x.lo.c), md(x.lo.d)]);
    row("최대 낙폭", x => (x.mdd < 0 ? [pct(x.mdd), md(x.mA.d) + " → " + md(x.mB.d), tone(x.mdd)] : ["없음", ""]));
    row("오른 날 · 내린 날", x => [x.up + " · " + x.down, ""]);
    if (sym !== "QQQ" && !N) add(out, "p", "QQQ 는 시작·끝 날짜가 똑같이 저장돼 있지 않아 견주지 못했습니다.", "cddw");
    // 실적 반응일 = 발표 뒤 첫 종가. 크게 움직인 날이 그날이면 함께 적는다
    const react = {}; days.forEach(e => { const i = R.findIndex(r => (e.when === "after" ? r.d > e.d : r.d >= e.d)); if (i >= 0) react[R[i].d] = 1; });
    add(out, "p", "크게 움직인 날", "dph"); const ul = add(out, "ul"); T.big.forEach(x => { const li = add(ul, "li", md(x.d) + "(" + wk(x.d) + ") "); add(li, "span", pct(x.v), "num " + tone(x.v)); if (react[x.d]) li.appendChild(document.createTextNode(" · 실적 발표 뒤 첫 거래일")); });
    const D = div && div.symbols[sym], ex = D && Array.isArray(D.history) ? D.history.filter(x => x.ex > T.a.d && x.ex <= T.z.d && x.amount > 0).sort((a, b) => (a.ex < b.ex ? -1 : 1)) : [], E = days.filter(e => e.d >= T.a.d && e.d <= T.z.d && !(e.d === T.z.d && e.when === "after")).sort((a, b) => (a.d < b.d ? -1 : 1));
    if (E.length || ex.length || earnBad || divBad) { add(out, "p", "그 사이 있었던 일", "dph"); const u = add(out, "ul");
      if (E.length) add(u, "li", "실적 발표 " + E.length + "번: " + E.map(e => md(e.d)).join(", ")); if (ex.length) add(u, "li", "배당락 " + ex.length + "번: " + ex.map(x => md(x.ex) + " 주당 $" + x.amount).join(", ") + " (위 등락에는 넣지 않음)");
      if (earnBad) add(u, "li", "실적 발표일 자료를 읽지 못했습니다.", "cddw"); if (divBad) add(u, "li", "배당 자료를 읽지 못했습니다.", "cddw"); }
    const rows = list.map(s => ({ s, x: same(s, T) })); if (rows.length > 1) {
      add(out, "p", "관심종목의 같은 기간", "dph"); const t2 = table("관심종목의 같은 기간 등락", ["종목", "등락", "최대 낙폭"]);
      rows.filter(r => r.x).forEach(({ s, x }) => { const tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; add(tr, "td", pct(x.pct), "num " + tone(x.pct)); add(tr, "td", x.mdd < 0 ? pct(x.mdd) : "없음", "num " + tone(x.mdd)); });
      const no = rows.filter(r => !r.x).map(r => r.s); add(out, "p", "관심종목 목록 순서 그대로입니다." + (no.length ? " " + no.join(", ") + "는 그때 기록이 없어 뺐습니다." : "")); }
  }
  window.paintChartDsp = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
