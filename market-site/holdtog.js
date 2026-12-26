// holdtog.js — 관심종목 탭 "내 보유를 지난 1년에 대 보면" 카드 안 "관심종목이 함께 내린 날, 내 보유는" (2026-12-25 개발 작업).
// 비교 탭 "같은 날 함께 내린 정도"(togcmp.js)가 고른 날(관심종목의 5분의 4 이상이 내린 날 · 오른 날)에 지금 보유가 얼마나 움직였을지를 달러로 본다.
// 날을 고르는 셈은 togcmp.js 의 tgdCalc 를 그대로 부른다(범위는 늘 관심종목 전체, 지난 252거래일). 금액은 holdrisk.js 와 같이 "지금 평가 금액 × 그날 하루 등락률" — 그때 실제로 갖고 있던 금액이 아니다.
// "보통"은 그날들의 가운데 값, 종목별 몫은 평균(평균만 종목끼리 더하면 전체와 꼭 맞는다). 둘을 섞어 적지 말 것.
// 보유 종목도 관심종목에 들어 있으면 날을 고르는 데 함께 들어간다. 그 사실을 화면에 적는다. 예측 · 비중 권유 · 점수를 만들지 않는다. 커넥터 호출 0, 저장하는 값 0. 글자는 textContent 로만.
// togcmp.js 다음, holdrisk.js 앞에 불러온다. htgCalc 는 node 로 테스트할 수 있다.
const HTG = { n: 252, min: 60, few: 10 };   // min = 보유의 저장 일봉이 이보다 짧으면 그 종목을 뺌(holdrisk.js 와 같은 값), few = 이보다 적은 날은 "표본 부족"
// C = tgdCalc 결과(from = 첫날 앞 거래일), list = [{sym, value}], rowsOf(sym) → 일봉(옛날이 앞), baseRows = QQQ 일봉, med = 가운데 값 함수
// → {ok, value, n 셈한 날, short 뺀 보유, from, to, dn, up, mix} / 묶음마다 {n, med, avg, lose, worst: {d, usd}, base QQQ 가운데 값(%), parts: [{sym, w, avg, med(%), lose}]}
function htgCalc(C, list, rowsOf, baseRows, med) {
  med = med || tgdMed; if (!C || !C.ok) return { ok: false, short: [] };
  const map = rows => new Map((Array.isArray(rows) ? rows : []).filter(r => r && !r.live && typeof r.d === "string" && isFinite(r.c) && r.c > 0).map(r => [r.d, r.c]));
  const all = list.filter(x => x.value > 0).map(x => ({ sym: x.sym, value: x.value, at: map(rowsOf(x.sym)) })), short = all.filter(x => x.at.size < HTG.min + 1).map(x => x.sym), L = all.filter(x => x.at.size >= HTG.min + 1);
  if (!L.length) return { ok: false, short };
  const B = map(baseRows), G = { dn: [], up: [], mix: [] }, value = L.reduce((s, x) => s + x.value, 0); let n = 0, from = "", to = "";
  C.days.forEach((x, i) => {
    const p = i ? C.days[i - 1].d : C.from; if (!L.every(h => h.at.has(x.d) && h.at.has(p))) return;   // 보유가 모두 그날과 앞날 종가를 가진 날만
    const r = L.map(h => (h.at.get(x.d) / h.at.get(p) - 1) * 100), q = B.has(x.d) && B.has(p) ? (B.get(x.d) / B.get(p) - 1) * 100 : null;
    G[x.z].push({ d: x.d, r, q, usd: r.reduce((s, v, k) => s + v / 100 * L[k].value, 0) }); n++; from = from || x.d; to = x.d;
  });
  if (n < HTG.min) return { ok: false, short };
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sum = A => (A.length ? { n: A.length, med: med(A.map(x => x.usd)), avg: mean(A.map(x => x.usd)), lose: A.filter(x => x.usd < 0).length, worst: A.reduce((a, x) => (x.usd < a.usd ? x : a)), base: A.every(x => x.q != null) ? med(A.map(x => x.q)) : null,
    parts: L.map((h, k) => { const r = A.map(x => x.r[k]); return { sym: h.sym, w: h.value / value * 100, avg: mean(r) / 100 * h.value, med: med(r), lose: r.filter(v => v < 0).length }; }).sort((a, b) => a.avg - b.avg) } : { n: 0, parts: [] });
  return { ok: true, value, n, short, from, to, least: n < C.n ? L.reduce((a, x) => (x.at.size < a.at.size ? x : a)).sym : "", dn: sum(G.dn), up: sum(G.up), mix: sum(G.mix) };
}
if (typeof module !== "undefined") module.exports = { HTG, htgCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  if (typeof tgdCalc !== "function" || typeof books === "undefined") return;
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const sgn = v => (v < 0 ? "\u2212" : "+"), tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up"), fix = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const gain = v => (Math.abs(v) < 0.005 ? "$0" : sgn(v) + "$" + fix(Math.abs(v), Math.abs(v) < 100 ? 2 : 0)), pct = v => (Math.abs(v) < 0.05 ? "0.0%" : sgn(v) + fix(Math.abs(v), 1) + "%"), ymd = d => d.slice(2).replace(/-/g, "/");
  const pool = () => order.filter(s => books[s] && books[s].rows);
  // holdrisk.js 가 다시 그릴지 정할 때 쓰는 열쇠: 관심종목 일봉이 늦게 들어오면 바뀐다
  window.htgKey = () => pool().map(s => s + books[s].rows.length).join();
  // holdrisk.js 의 paint 가 카드를 펼쳤을 때 부른다. list = 지금 보유 [{sym, value}]
  window.htgPaint = (out, list) => {
    const map = {}, syms = pool(); syms.forEach(s => { map[s] = bdzRows(books[s].rows); });
    const C = tgdCalc(map, syms, HTG.n), R = htgCalc(C, list, s => (books[s] || {}).rows, (books.QQQ || {}).rows);
    const s = el(out, "div", "hks"), bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), say = (p, t) => p.appendChild(document.createTextNode(t)); s.id = "hrkTog";
    el(s, "h3", "", "관심종목이 함께 내린 날, 내 보유는");
    if (!R.ok) { el(s, "p", "", C.ok ? "보유 종목의 저장 일봉이 " + HTG.min + "거래일보다 짧아 아직 셈할 수 없습니다." : "저장 일봉이 " + HTG.n + "거래일을 채운 관심종목이 " + TGD_LEAST + "개 이상이어야 셈할 수 있습니다(지금 " + C.used.length + "개)."); return; }
    const share = v => pct(v / R.value * 100), D = R.dn, m = C.used.length, p = el(s, "p");
    say(p, "지난 " + R.n + "거래일 가운데 관심종목 " + m + "개 중 " + C.need + "개 이상이 함께 내린 날은 "); bold(p, D.n + "일"); say(p, D.n ? "입니다. 그런 날 지금 보유는 보통 " : "입니다.");
    if (D.n) { bold(p, gain(D.med) + " (" + share(D.med) + ")", tone(D.med)); say(p, " 움직였고, " + D.n + "일 중 " + D.lose + "일 내렸습니다." + (D.base == null ? "" : " 같은 날 QQQ 는 보통 " + pct(D.base) + "입니다.")); }
    const t = el(s, "table"), hr = el(el(t, "thead"), "tr"), tb = el(t, "tbody"); t.setAttribute("aria-label", "관심종목이 함께 내린 날 · 오른 날 · 엇갈린 날에 지금 보유가 움직인 금액");
    ["그날 관심종목", "보통", "가장 나빴던 날", "내린 날"].forEach(x => { el(hr, "th", "", x).scope = "col"; });
    [["거의 모두 내림", D], ["거의 모두 오름", R.up], ["엇갈림", R.mix]].forEach(([name, g]) => {
      const tr = el(tb, "tr"), th = el(tr, "th", "", name); th.scope = "row"; el(th, "small", "", g.n + "일"); if (g.n < HTG.few) el(th, "small", "hkw", "표본 부족");
      if (!g.n) { for (let i = 0; i < 3; i++) el(tr, "td", "num", "–"); return; }
      const a = el(tr, "td", "num " + tone(g.med), gain(g.med)); el(a, "small", "num", share(g.med)); const b = el(tr, "td", "num " + tone(g.worst.usd), gain(g.worst.usd)); el(b, "small", "num", share(g.worst.usd)); el(b, "small", "num", ymd(g.worst.d));
      const c = el(tr, "td", "num", Math.round(g.lose / g.n * 100) + "%"); el(c, "small", "num", g.lose + "일");
    });
    if (D.n && D.parts.length > 1) {
      const q = el(s, "p"), top = Math.max(...D.parts.map(x => Math.abs(x.avg))); say(q, "거의 모두 내린 날의 평균은 "); bold(q, gain(D.avg), tone(D.avg)); say(q, "이고, 종목마다 나누면 이렇습니다.");
      const u = el(s, "ul"); u.setAttribute("aria-label", "거의 모두 내린 날 종목마다의 평균 금액");
      D.parts.forEach(x => {
        const li = el(u, "li"); el(li, "b", "", x.sym); el(li, "span", "num " + tone(x.avg), gain(x.avg));
        const i = el(el(li, "span", "hkb"), "i"); i.style.width = (top ? Math.abs(x.avg) / top * 100 : 0) + "%"; i.style.background = x.avg < 0 ? "var(--down)" : "var(--up)";
        el(li, "small", "num", "보통 " + pct(x.med) + " · " + D.n + "일 중 " + x.lose + "일 내림"); el(li, "small", "num", "금액 비중 " + Math.round(x.w) + "%");
      });
    }
    if (R.least) el(s, "p", "hkw", R.least + " 의 저장 일봉이 짧아 " + HTG.n + "거래일 대신 " + R.n + "거래일만 봤습니다.");
    if (R.short.length) el(s, "p", "hkw", "일봉이 짧아 뺀 보유: " + R.short.join(", "));
    el(s, "p", "hkf", "거의 모두 = 관심종목의 5분의 4 이상. 보통 = 그날들의 가운데 값. 막대는 평균 금액의 크기이고, 종목별 평균을 더하면 전체 평균이 됩니다. 보유 종목도 관심종목이면 날을 고르는 데 들어가 함께 내린 비율이 그만큼 높게 나올 수 있습니다. " + R.from + " ~ " + R.to + " 확정 종가의 하루 등락률에 지금 평가 금액을 곱한 셈이며(분할 조정, 배당·환율 미반영) 그때 실제 계좌 기록이 아닙니다. 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  };
})();
