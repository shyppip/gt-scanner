// holdrisk.js — 관심종목 탭 "내 보유를 지난 1년에 대 보면" 카드 (2026-12-22 14:50 개발 작업).
// 지금 보유(종목마다 평가 금액)에 지난 1년 저장 일봉의 하루·5거래일·20거래일 등락을 그대로 곱해, 그때와 똑같이 움직이면 전체가 몇 달러 달라지는지 셈한다.
// 보이는 것: 기간마다 가장 나빴던 때·나쁜 쪽 10% 선·가운데·가장 좋았던 때, 가장 나빴던 하루의 종목별 몫, 나스닥(QQQ)이 2% 넘게 내린 날·오른 날의 가운데 값.
// 지난 기록에 지금 금액을 곱한 것일 뿐 — 앞으로의 최대 손실·확률·예측이 아니고, 비중을 권하거나 사고팔라는 말을 만들지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만.
// 보유 값은 holdsum.js 의 hsmGet 만 읽는다. holdsum.js 다음, status.js 앞에 불러온다. hrkCalc 는 node 로 테스트할 수 있다(백분위는 holdview.js 의 hdvQ).
const HRK = { days: 252, min: 60, hs: [1, 5, 20], drop: 2, few: 10 };   // days = 하루 등락 개수, min = 이보다 짧은 종목은 뺌, few = 이보다 적으면 "표본 부족"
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
  return { ok: true, value, n: L.length, days: D.length - 1, from: D[0], to: D[D.length - 1], short, least: D.length - 1 < HRK.days ? least.sym : "", spans, parts, base: B.size ? { down: side(dn), up: side(up) } : null };
}
if (typeof module !== "undefined") module.exports = { HRK, hrkCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function") return;
  const KEY = "watch-risk-open", B = "#hrk"; let open = window.innerWidth >= 820, painted = "";
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none}"
    + B + " .hkh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hkh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hkout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .up," + B + " p b.up{color:var(--up)}" + B + " .down," + B + " p b.down{color:var(--down)}" + B + " .hkw{color:var(--ma5)}" + B + " .hkf{font-size:11.5px;color:var(--muted)}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:8px 0 8px 4px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-weight:500}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;padding-left:0;width:28%}" + B + " td small," + B + " th small{display:block;font-size:11px;font-weight:400;color:var(--muted);line-height:1.4}" + B + " th small{font-family:var(--body)}@media (max-width:379px){" + B + " th:first-child{width:25%}" + B + " td small{font-size:10px}}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const sgn = v => (v < 0 ? "\u2212" : "+"), tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up"), fix = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : sgn(v) + "$" + fix(Math.abs(v), Math.abs(v) < 100 ? 2 : 0)), pct = v => (Math.abs(v) < 0.05 ? "0.0%" : sgn(v) + fix(Math.abs(v), 1) + "%"), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const box = document.createElement("section"); box.id = "hrk"; box.setAttribute("aria-label", "내 보유를 지난 1년에 대 보기"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hkh", "내 보유를 지난 1년에 대 보면"), arrow = el(head, "i"), out = el(box, "div", "hkout"); head.type = "button";
  function paint() {
    const H = window.hsmGet(); if (!H || !H.rows.length) { box.hidden = true; painted = ""; return; }
    box.hidden = false;
    const key = JSON.stringify([open, H.miss, H.rows.map(x => [x.sym, x.value, (books[x.sym].rows || []).length])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    const R = hrkCalc(H.rows, s => (books[s] || {}).rows, (books.QQQ || {}).rows), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), say = (p, t) => p.appendChild(document.createTextNode(t));
    if (!R.ok) { el(out, "p", "", "보유 종목이 함께 가진 저장 일봉이 " + HRK.min + "거래일보다 짧아 아직 셈할 수 없습니다" + (R.short.length ? "(" + R.short.join(", ") + ")" : "") + "."); return; }
    const share = v => pct(v / R.value * 100), one = R.spans[0], p = el(out, "p");
    say(p, "가장 나빴던 하루(" + ymd(one.worst.to) + ")와 똑같이 움직이면 지금 보유는 "); bold(p, gain(one.worst.usd) + " (" + share(one.worst.usd) + ")", tone(one.worst.usd)); say(p, one.worst.usd < 0 ? "입니다." : "입니다(내린 날이 없었음).");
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
    const few = R.spans.filter(x => x.apart < HRK.few);
    if (few.length) el(out, "p", "hkw", few.map(x => x.h + "거래일").join("·") + " 칸은 겹치지 않는 기간이 " + few.map(x => x.apart + "번").join("·") + "뿐이라 표본 부족입니다.");
    if (R.least) el(out, "p", "hkw", R.least + " 의 저장 일봉이 짧아 1년 대신 " + R.days + "거래일만 봤습니다.");
    if (R.short.length || H.miss.length) el(out, "p", "hkw", "일봉이 짧거나 없어 뺀 종목: " + R.short.concat(H.miss).join(", "));
    el(out, "p", "hkf", "지금 평가 금액(비중)에 " + R.from + " ~ " + R.to + " 확정 종가의 등락률을 그대로 곱했습니다(" + R.days + "거래일, 분할 조정, 배당·환율 미반영). 그때 실제로 갖고 있던 금액의 기록이 아닙니다. 5·20거래일은 하루씩 밀며 세어 기간끼리 겹치고, 겹치지 않게 세면 " + R.spans[1].apart + "번·" + R.spans[2].apart + "번입니다. 앞으로 이보다 더 크게 내릴 수 있습니다. 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
