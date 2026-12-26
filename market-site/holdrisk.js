// holdrisk.js — 관심종목 탭 "내 보유를 지난 1년에 대 보면" 카드 (2026-12-22 14:50 개발 작업).
// 지금 보유(종목마다 평가 금액)에 지난 1년 저장 일봉의 하루·5거래일·20거래일 등락을 그대로 곱해, 그때와 똑같이 움직이면 전체가 몇 달러 달라지는지 셈한다.
// 보이는 것: 기간마다 가장 나빴던 때·나쁜 쪽 10% 선·가운데·가장 좋았던 때, 가장 나빴던 하루의 종목별 몫, 나스닥(QQQ)이 2% 넘게 내린 날·오른 날의 가운데 값.
// (2026-12-24 22:15 개발 작업) "흔들림을 어느 종목이 만드나": 최근 60거래일(과 함께 가진 전체 기간)에 전체 하루 흔들림(표준편차)에서 종목마다 차지하는 몫, 나눠 담아 줄어든 만큼, 가장 함께·따로 움직인 두 종목(hrkShare).
// (2026-12-25 05:10 개발 작업) "1년 전부터 그대로 들고 있었다면": 지금 주식 수를 첫날부터 그대로 들고 있었다고 놓은 전체 금액의 선, 고점에서 가장 크게 내려간 때와 종목별 몫, 되찾은 날, 지금 자리, 같은 돈의 QQQ(hrkPath). 낙폭 셈은 compare.js 의 cmpDrawdown 그대로.
// (2026-12-25 개발 작업) "관심종목이 함께 내린 날, 내 보유는"은 holdtog.js 가 이 카드 안에 그린다(htgPaint).
// 지난 기록에 지금 금액을 곱한 것일 뿐 — 앞으로의 최대 손실·확률·예측이 아니고, 비중을 권하거나 사고팔라는 말을 만들지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 보유 값은 holdsum.js 의 hsmGet 만 읽는다. holdsum.js 다음, status.js 앞에 불러온다. hrkCalc 는 node 로 테스트할 수 있다(백분위는 holdview.js 의 hdvQ).
const HRK = { days: 252, min: 60, hs: [1, 5, 20], drop: 2, few: 10, near: 60, gap: 5, deep: 10 };   // days = 하루 등락 개수, min = 이보다 짧은 종목은 뺌, few = 이보다 적으면 "표본 부족", near = 흔들림 몫을 보는 최근 하루 등락 개수, deep = 고점에서 이만큼(%) 넘게 내려가 있던 날을 셈, gap = 비중과 몫이 이만큼(%p) 벌어지면 색으로 보임
// L = [{sym, value, at: Map(날짜 → 종가)}], D = 모두가 가진 날(옛날이 앞), n = 끝에서 볼 하루 등락 개수.
// 전체 하루 흔들림 = 날마다 (금액 × 등락률)을 더한 값의 표준편차. 종목 몫 = 그 종목 금액 변화와 전체 변화의 공분산 ÷ 전체 분산 → 모두 더하면 정확히 100%, 다른 종목을 덜어 주면 음수.
// solo = 종목마다 따로 잰 표준편차의 합(모두 늘 똑같은 쪽으로 움직였을 때의 흔들림). 상관계수는 두 종목 하루 등락률끼리
function hrkShare(L, D, n) {
  const days = D.slice(-(n + 1)), N = days.length - 1, value = L.reduce((s, x) => s + x.value, 0);
  if (L.length < 2 || N < 2 || !(value > 0)) return null;
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length, dev = a => { const m = mean(a); return a.map(v => v - m); }, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0) / (N - 1);
  const V = L.map(x => ({ sym: x.sym, value: x.value, z: dev(days.slice(1).map((d, i) => x.value * (x.at.get(d) / x.at.get(days[i]) - 1))) }));
  const T = V[0].z.map((_, i) => V.reduce((s, x) => s + x.z[i], 0)), tv = dot(T, T); if (!(tv > 0)) return null;
  V.forEach(x => { x.sd = Math.sqrt(dot(x.z, x.z)); });
  const sd = Math.sqrt(tv), solo = V.reduce((s, x) => s + x.sd, 0), pairs = [];
  V.forEach((a, i) => V.slice(i + 1).forEach(b => { if (a.sd > 0 && b.sd > 0) pairs.push({ a: a.sym, b: b.sym, corr: dot(a.z, b.z) / a.sd / b.sd }); }));
  pairs.sort((x, y) => y.corr - x.corr);
  return { n: N, from: days[0], to: days[N], sd, solo, cut: (1 - sd / solo) * 100, pairs, rows: V.map(x => ({ sym: x.sym, w: x.value / value * 100, share: dot(x.z, T) / tv * 100, sd: x.sd / x.value * 100 })).sort((x, y) => y.share - x.share) };
}
// 지금 주식 수를 D 첫날부터 그대로 들고 있었다면. 날마다 전체 = Σ 지금 금액 × (그날 종가 ÷ 마지막 종가) → 마지막 날은 지금 금액과 꼭 같다.
// B = Map(QQQ 날짜 → 종가). 모든 날이 있을 때만 첫날 같은 돈을 QQQ 에 넣은 선을 함께 준다. dd = cmpDrawdown(node 시험 때 넘김)
// drop = 최대 낙폭: usd · pct · days(고점 → 바닥 거래일) · back(바닥 → 되찾은 거래일, 아직이면 null) · parts(고점 → 바닥 종목별 달러, 모두 더하면 usd)
function hrkPath(L, D, B, dd) {
  dd = dd || (typeof cmpDrawdown === "function" ? cmpDrawdown : null); if (!dd || !L.length || D.length < 2) return null;
  const end = D[D.length - 1], at = (x, d) => x.value * (x.at.get(d) / x.at.get(end)), val = D.map(d => ({ d, c: L.reduce((s, x) => s + at(x, d), 0) }));
  const r = dd(val, 0); if (r.short) return null;
  let top = 0, deep = 0; val.forEach(x => { top = Math.max(top, x.c); if ((x.c / top - 1) * 100 <= -HRK.deep) deep++; });
  const m = r.mdd, i = m ? D.indexOf(m.peakD) : -1, k = m ? D.indexOf(m.troughD) : -1;
  const drop = m ? { usd: m.troughC - m.peakC, pct: m.pct, from: m.peakD, to: m.troughD, days: k - i, rec: m.rec, back: m.rec ? D.indexOf(m.rec) - k : null, need: m.need,
    parts: L.map(x => ({ sym: x.sym, usd: at(x, m.troughD) - at(x, m.peakD), pct: (x.at.get(m.troughD) / x.at.get(m.peakD) - 1) * 100 })).sort((a, b) => a.usd - b.usd) } : null;
  let base = null;
  if (B && D.every(d => B.has(d)) && !(L.length === 1 && L[0].sym === "QQQ")) { const bv = D.map(d => ({ d, c: val[0].c * B.get(d) / B.get(D[0]) })), b = dd(bv, 0); base = { val: bv, pct: (bv[bv.length - 1].c / bv[0].c - 1) * 100, mdd: b.mdd ? b.mdd.pct : 0, from: b.mdd ? b.mdd.peakD : null, to: b.mdd ? b.mdd.troughD : null }; }
  return { n: D.length - 1, val, first: val[0].c, last: val[val.length - 1].c, pct: (val[val.length - 1].c / val[0].c - 1) * 100, peak: r.peak, now: r.fromPeak, nowUsd: val[val.length - 1].c - r.peak.c, since: D.length - 1 - D.indexOf(r.peak.d), deep, drop, base };
}
// list = [{sym, value}], rowsOf(sym) → 일봉(옛날이 앞), baseRows = QQQ 일봉
function hrkCalc(list, rowsOf, baseRows) {
  const Q = typeof hdvQ === "function" ? hdvQ : require("./holdview.js").hdvQ;
  const clean = rows => (Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0);
  const all = list.filter(x => x.value > 0).map(x => ({ sym: x.sym, value: x.value, R: clean(rowsOf(x.sym)) }));
  const short = all.filter(x => x.R.length < HRK.min + 1).map(x => x.sym), L = all.filter(x => x.R.length >= HRK.min + 1);
  if (!L.length) return { ok: false, short };
  L.forEach(x => { x.at = new Map(x.R.map(r => [r.d, r.c])); });
  const D = L[0].R.map(r => r.d).filter(d => L.every(x => x.at.has(d))).slice(-(HRK.days + 1));   // 셈에 넣은 종목이 모두 가진 날만
  if (D.length < HRK.min + 1) return { ok: false, short };
  const value = L.reduce((s, x) => s + x.value, 0), least = L.reduce((a, x) => (x.R.length < a.R.length ? x : a));
  const part = (x, a, b) => x.value * (x.at.get(b) / x.at.get(a) - 1), move = (a, b) => L.reduce((s, x) => s + part(x, a, b), 0);
  const spans = HRK.hs.map(h => {
    const P = []; for (let i = 0; i + h < D.length; i++) P.push({ from: D[i], to: D[i + h], usd: move(D[i], D[i + h]) });
    const s = P.map(x => x.usd).sort((a, b) => a - b);
    return { h, n: P.length, apart: Math.floor((D.length - 1) / h), worst: P.reduce((a, x) => (x.usd < a.usd ? x : a)), best: P.reduce((a, x) => (x.usd > a.usd ? x : a)), q10: Q(s, 0.1), med: Q(s, 0.5) };
  });
  const w = spans[0].worst, parts = L.map(x => ({ sym: x.sym, usd: part(x, w.from, w.to), pct: (x.at.get(w.to) / x.at.get(w.from) - 1) * 100 })).sort((a, b) => a.usd - b.usd);
  const B = new Map(clean(baseRows).map(r => [r.d, r.c])), dn = [], up = [];
  for (let i = 1; i < D.length; i++) { if (!B.has(D[i]) || !B.has(D[i - 1])) continue; const q = (B.get(D[i]) / B.get(D[i - 1]) - 1) * 100; if (q <= -HRK.drop) dn.push(move(D[i - 1], D[i])); else if (q >= HRK.drop) up.push(move(D[i - 1], D[i])); }
  const side = a => ({ n: a.length, med: a.length ? Q(a.slice().sort((x, y) => x - y), 0.5) : null, lose: a.filter(v => v < 0).length });
  return { ok: true, value, n: L.length, days: D.length - 1, from: D[0], to: D[D.length - 1], short, least: D.length - 1 < HRK.days ? least.sym : "", spans, parts, near: hrkShare(L, D, HRK.near), full: D.length - 1 > HRK.near ? hrkShare(L, D, HRK.days) : null, base: B.size ? { down: side(dn), up: side(up) } : null, path: hrkPath(L, D, B) };
}
if (typeof module !== "undefined") module.exports = { HRK, hrkCalc, hrkShare, hrkPath };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function") return;
  const KEY = "watch-risk-open", B = "#hrk"; let open = window.innerWidth >= 820, painted = "";
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .hkh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hkh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hkout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}" + B + " .hkw{color:var(--ma5)}" + B + " .hkf{font-size:11.5px;color:var(--muted)}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:28%}" + B + " td small," + B + " th small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.4}" + B + " th small{font-family:var(--body)}@media (max-width:379px){" + B + " th:first-child{width:25%}" + B + " td small{font-size:10px}}"
    + B + " .hks{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:8px}" + B + " .hks h3{margin:0;font-size:14px;font-weight:600}" + B + " .hks ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}"
    + B + " .hks li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;font-size:13px}" + B + " .hks li>.num:not(small){text-align:right}" + B + " .hks li>small{font-size:11px;color:var(--muted);text-align:right}" + B + " .hks li>small:first-of-type{text-align:left}" + B + " .hks .hkb{grid-column:1/-1;display:block;height:6px;border-radius:3px;background:var(--line);overflow:hidden}" + B + " .hks .hkb i{display:block;height:100%;background:var(--muted)}" + B + " .hks .hkb.on i{background:var(--ma5)}"
    + B + " .hks svg{display:block;width:100%;height:132px}#hrkPath p b{white-space:nowrap}" + "#hrkTog{scroll-margin-top:64px}#hrkTog th:first-child{width:27%}" + B + " .hkl{display:flex;flex-wrap:wrap;gap:2px 14px;font-size:12px;color:var(--soft)}" + B + " .hkl i{display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const sgn = v => (v < 0 ? "\u2212" : "+"), tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up"), fix = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : sgn(v) + "$" + fix(Math.abs(v), Math.abs(v) < 100 ? 2 : 0)), pct = v => (Math.abs(v) < 0.05 ? "0.0%" : sgn(v) + fix(Math.abs(v), 1) + "%"), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const box = document.createElement("section"); box.id = "hrk"; box.setAttribute("aria-label", "내 보유를 지난 1년에 대 보기"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hkh", "내 보유를 지난 1년에 대 보면"), arrow = el(head, "i"), out = el(box, "div", "hkout"); head.type = "button";
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false;
    const key = JSON.stringify([open, H.miss, H.rows.map(x => [x.sym, x.value, (books[x.sym].rows || []).length]), open && window.htgKey ? window.htgKey() : ""]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    const R = hrkCalc(H.rows, s => (books[s] || {}).rows, (books.QQQ || {}).rows), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), say = (p, t) => p.appendChild(document.createTextNode(t));
    if (!R.ok) { el(out, "p", "", "보유 종목이 함께 가진 저장 일봉이 " + HRK.min + "거래일보다 짧아 아직 셈할 수 없습니다" + (R.short.length ? "(" + R.short.join(", ") + ")" : "") + "."); return; }
    const share = v => pct(v / R.value * 100), one = R.spans[0], p = el(out, "p");
    say(p, "가장 나빴던 하루(" + ymd(one.worst.to) + ")와 똑같이 움직이면 지금 보유는 "); bold(p, gain(one.worst.usd) + " (" + share(one.worst.usd) + ")", tone(one.worst.usd)); say(p, one.worst.usd < 0 ? "입니다." : "입니다(내린 날이 없었음).");
    const M = R.near, whole = v => (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(0) + "%";
    if (M && !open) { const T = M.rows[0], q = el(out, "p"); say(q, "최근 " + M.n + "거래일 흔들림의 "); bold(q, whole(T.share)); say(q, "는 " + T.sym + "(금액 비중 " + whole(T.w) + ")에서 나왔습니다."); }
    if (!open) return;
    const t = el(out, "table"); t.setAttribute("aria-label", "지난 기간 등락을 지금 보유 금액에 곱한 값"); const hr = el(el(t, "thead"), "tr");
    ["기간", ...R.spans.map(x => (x.h === 1 ? "하루" : x.h + "거래일"))].forEach(x => { el(hr, "th", "", x).scope = "col"; });
    const tb = el(t, "tbody"), row = (name, small, get, when) => { const tr = el(tb, "tr"), th = el(tr, "th", "", name); th.scope = "row"; if (small) el(th, "small", "", small); R.spans.forEach(x => { const v = get(x), td = el(tr, "td", "num " + tone(v), gain(v)); el(td, "small", "num", share(v)); if (when) { const w = when(x); el(td, "small", "num", x.h === 1 ? ymd(w.to) : md(w.from) + "~" + md(w.to)); } }); };
    row("가장 나빴던 때", "", x => x.worst.usd, x => x.worst); row("나쁜 쪽 10%", "열에 하나는 더 나빴음", x => x.q10); row("가운데", "절반은 이보다 위", x => x.med); row("가장 좋았던 때", "", x => x.best.usd, x => x.best);
    if (R.parts.length > 1) { const q = el(out, "p"); say(q, ymd(one.worst.to) + " 하루의 종목별 몫: "); R.parts.forEach((x, i) => { if (i) say(q, " · "); say(q, x.sym + " "); bold(q, gain(x.usd), tone(x.usd)); say(q, "(" + pct(x.pct) + ")"); }); }
    if (R.base) [["down", "내린"], ["up", "오른"]].forEach(([k, w]) => {
      const S = R.base[k], q = el(out, "p"); say(q, "나스닥 100(QQQ)이 하루 " + HRK.drop + "% 넘게 " + w + " 날 " + S.n + "번"); if (!S.n) { say(q, " — 셀 날이 없습니다."); return; }
      say(q, ": 가운데 값 "); bold(q, gain(S.med) + " (" + share(S.med) + ")", tone(S.med)); say(q, ", 지금 보유가 내렸을 날 " + S.lose + "번" + (S.n < HRK.few ? " (표본 부족)" : "") + ".");
    });
    if (R.path) held(R.path, bold, say, R.n);
    if (M) shares(M, R.full, whole, bold, say);
    if (typeof window.htgPaint === "function") { const k = out.childNodes.length; try { window.htgPaint(out, H.rows); } catch (e) { while (out.childNodes.length > k) out.lastChild.remove(); } }   // "관심종목이 함께 내린 날, 내 보유는"(holdtog.js). 실패하면 그 칸만 빠진다
    const few = R.spans.filter(x => x.apart < HRK.few);
    if (few.length) el(out, "p", "hkw", few.map(x => x.h + "거래일").join("·") + " 칸은 겹치지 않는 기간이 " + few.map(x => x.apart + "번").join("·") + "뿐이라 표본 부족입니다.");
    if (R.least) el(out, "p", "hkw", R.least + " 의 저장 일봉이 짧아 1년 대신 " + R.days + "거래일만 봤습니다.");
    if (R.short.length || H.miss.length) el(out, "p", "hkw", "일봉이 짧거나 없어 뺀 종목: " + R.short.concat(H.miss).join(", "));
    el(out, "p", "hkf", "지금 평가 금액(비중)에 " + R.from + " ~ " + R.to + " 확정 종가의 등락률을 그대로 곱했습니다(" + R.days + "거래일, 분할 조정, 배당·환율 미반영). 그때 실제로 갖고 있던 금액의 기록이 아닙니다. 5·20거래일은 하루씩 밀며 세어 기간끼리 겹치고, 겹치지 않게 세면 " + R.spans[1].apart + "번·" + R.spans[2].apart + "번입니다. 앞으로 이보다 더 크게 내릴 수 있습니다. 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  // "1년 전부터 그대로 들고 있었다면" — 전체 금액 선(흰색)과 같은 돈의 QQQ(파란 점선), 가장 크게 내려간 구간은 붉은 바탕
  function held(P, bold, say, count) {
    const s = el(out, "div", "hks"), X = P.drop, days = n => n + "거래일"; s.id = "hrkPath"; el(s, "h3", "", (P.n >= HRK.days ? "1년 전" : P.n + "거래일 전") + "부터 그대로 들고 있었다면");
    const W = 320, H = 132, all = P.val.concat(P.base ? P.base.val : []).map(x => x.c), lo = Math.min(...all), hi = Math.max(...all), NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    const x = i => i / P.n * W, y = v => 5 + (hi - v) / (hi - lo || 1) * (H - 10), path = a => a.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v.c).toFixed(1)).join(""), idx = d => P.val.findIndex(v => v.d === d);
    const put = (t, o) => { const e = document.createElementNS(NS, t); Object.keys(o).forEach(k => e.setAttribute(k, o[k])); e.setAttribute("vector-effect", "non-scaling-stroke"); svg.appendChild(e); };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "지금 주식 수를 그대로 들고 있었을 때의 전체 금액 선. " + ymd(P.val[0].d) + " $" + fix(P.first, 0) + " 에서 " + ymd(P.val[P.n].d) + " $" + fix(P.last, 0) + ". 값은 아래 글과 같습니다");
    if (X) put("rect", { x: x(idx(X.from)).toFixed(1), y: 0, width: Math.max(1.5, x(X.days)).toFixed(1), height: H, fill: "var(--down)", opacity: 0.16 });
    if (P.base) put("path", { d: path(P.base.val), fill: "none", stroke: "var(--ma20)", "stroke-width": 1.5, "stroke-dasharray": "4 3" });
    put("path", { d: path(P.val), fill: "none", stroke: "var(--ink)", "stroke-width": 2 }); s.appendChild(svg);
    const g = el(s, "div", "hkl"), leg = (c, t) => { const z = el(g, "span"); el(z, "i").style.background = c; say(z, t); };
    leg("var(--ink)", "내 보유 " + pct(P.pct)); if (P.base) leg("var(--ma20)", "같은 돈을 QQQ 에 " + pct(P.base.pct)); if (X) leg("var(--down)", "가장 크게 내려간 구간");
    if (!X) { el(s, "p", "", "이 기간에는 고점에서 내려간 날이 없었습니다."); }
    else {
      const p = el(s, "p"); say(p, "가장 크게 내려간 때는 " + ymd(X.from) + " ~ " + ymd(X.to) + "(" + days(X.days) + ")로, 고점에서 "); bold(p, gain(X.usd) + " (" + pct(X.pct) + ")", "down"); say(p, X.rec ? "였습니다. 그 고점을 되찾기까지 바닥에서 " + days(X.back) + "이 걸렸습니다(" + ymd(X.rec) + ")." : "였습니다. 그 고점은 아직 되찾지 못했고, 되찾으려면 지금보다 " + pct(X.need) + " 올라야 합니다.");
      if (count > 1) { const q = el(s, "p"); say(q, "그때 종목별 몫: "); X.parts.forEach((z, i) => { if (i) say(q, " · "); say(q, z.sym + " "); bold(q, gain(z.usd), tone(z.usd)); say(q, "(" + pct(z.pct) + ")"); }); }
      const r = el(s, "p"); if (P.since) { say(r, "지금은 " + ymd(P.peak.d) + " 고점보다 "); bold(r, gain(P.nowUsd) + " (" + pct(P.now) + ")", tone(P.nowUsd)); say(r, " 자리이고, 그 고점에서 " + days(P.since) + " 지났습니다."); } else say(r, "지금이 이 기간의 가장 높은 자리입니다.");
      say(r, " 고점에서 " + HRK.deep + "% 넘게 내려가 있던 날은 " + (P.n + 1) + "일 중 "); bold(r, P.deep + "일"); say(r, "입니다.");
      if (P.base) { const q = el(s, "p"); say(q, "같은 기간 QQQ 의 최대 낙폭은 "); bold(q, pct(P.base.mdd), tone(P.base.mdd)); say(q, P.base.from ? "(" + ymd(P.base.from) + " ~ " + ymd(P.base.to) + ")였습니다." : "였습니다."); }
    }
    el(s, "p", "hkf", "지금 가진 주식 수를 " + ymd(P.val[0].d) + "부터 사고팔지 않고 들고 있었다고 놓은 셈(마지막 " + ymd(P.val[P.n].d) + " 종가를 지금 금액에 맞춤)이며 실제 내 계좌 기록이 아닙니다. 이미 오른 종목을 지금 갖고 있으면 지난 선은 좋게 보이기 쉬우니 성적으로 보지 마세요. 종가 기준이라 장중에는 더 깊이 내려갔을 수 있고, 앞으로의 최대 손실을 뜻하지 않습니다.");
  }
  // "흔들림을 어느 종목이 만드나" — 금액 비중(회색)과 흔들림 몫(색)을 나란히
  function shares(M, F, whole, bold, say) {
    const s = el(out, "div", "hks"); el(s, "h3", "", "흔들림을 어느 종목이 만드나"); s.id = "hrkShare";
    const p = el(s, "p"); say(p, "최근 " + M.n + "거래일로 보면 지금 보유의 하루 흔들림(표준편차)은 "); bold(p, "±$" + fix(M.sd, M.sd < 100 ? 2 : 0)); say(p, "입니다. 종목이 늘 같은 쪽으로만 움직였다면 ±$" + fix(M.solo, M.solo < 100 ? 2 : 0) + " — 서로 다르게 움직여 "); bold(p, whole(M.cut)); say(p, " 줄었습니다.");
    const u = el(s, "ul"); u.setAttribute("aria-label", "종목별 금액 비중과 흔들림 몫");
    M.rows.forEach(x => {
      const li = el(u, "li"), old = F && F.rows.find(z => z.sym === x.sym), d = x.share - x.w; el(li, "b", "", x.sym);
      const v = el(li, "span", "num"); say(v, "흔들림 "); el(v, "b", d >= HRK.gap ? "hkw" : "", whole(x.share));
      const bar = (c, w) => { el(el(li, "span", "hkb" + c), "i").style.width = Math.max(0, Math.min(100, w)) + "%"; }; bar(" on", x.share); bar("", x.w);
      el(li, "small", "num", "금액 비중 " + whole(x.w) + " · 하루 ±" + x.sd.toFixed(1) + "%"); el(li, "small", "num", x.share < 0 ? "전체 흔들림을 덜어 줌" : old ? F.n + "거래일로는 " + whole(old.share) : "");
    });
    if (M.pairs.length) { const P = M.pairs, a = P[0], z = P[P.length - 1], q = el(s, "p"), two = (t, x) => { say(q, t + x.a + " · " + x.b + " "); bold(q, (x.corr < 0 ? "\u2212" : "") + Math.abs(x.corr).toFixed(2)); }; two(P.length > 1 ? "가장 함께 움직인 두 종목 " : "두 종목이 함께 움직인 정도 ", a); if (P.length > 1) two(", 가장 따로 움직인 두 종목 ", z); say(q, " (1이면 늘 같은 쪽, 0이면 따로)."); }
    el(s, "p", "hkf", "색 막대는 흔들림 몫, 회색 막대는 금액 비중입니다. 몫을 모두 더하면 100%이고, 비중보다 " + HRK.gap + "%p 이상 큰 몫은 주황 글자입니다. 흔들림에는 오른 날과 내린 날이 모두 들어갑니다. " + M.from + " ~ " + M.to + " 확정 종가 기준이며, 큰 뉴스가 있던 며칠에 따라 몫이 크게 달라집니다. 비중을 권하는 값이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  // 비교 탭 "같은 날 함께 내린 정도" 표의 "내 보유로 보기" 단추(togcmp.js). 펼침 기억은 바꾸지 않는다
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest("#cmpTgdMine")) return; open = true; showTab("watch"); safe(); let n = 0;
    const go = () => { const x = document.getElementById("hrkTog"); if (x) x.scrollIntoView({ block: "start" }); if (++n < 4) setTimeout(go, 120); }; requestAnimationFrame(go);   // 위 카드가 늦게 그려져 밀리면 다시 맞춘다
  });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
