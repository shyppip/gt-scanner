// holdcheck.js — 관심종목 탭 "주가와 환율이 바뀐다면" 카드 안 "베타 어림이 지난 기록에서 맞았나" (2026-12-24 개발 작업).
// 날마다 그 앞 252거래일(HWI.days, 카드와 같음)의 하루 등락으로만 베타를 재고, 바로 뒤 5 · 21거래일에 QQQ 가 실제로 움직인 %를 곱한 어림을 그 종목이 실제로 움직인 %와 견준다(고정 규칙 7-1: 뒤의 자료는 베타에 쓰지 않는다).
// 기준선 둘(QQQ 와 같은 %로 움직인다고 · 그대로라고)을 늘 함께 보이고, 기준선보다 나은지는 견준 때를 h 개씩 묶어 1,000번 다시 뽑은 95% 범위로만 말한다(7-3 · 7-6). 겹치지 않는 때가 10번 미만이면 "표본 부족"이라 판정하지 않는다(7-4 · 7-5).
// 오른 때 · 내린 때(side): 같은 때들을 QQQ 가 실제로 오른 때와 내린 때로 갈라 어긋남과 치우침(실제 − 어림)을 따로 잰다. 치우쳤다는 말은 '내 보유'에만, 겹치지 않는 때가 10번 이상이고 다시 뽑은 95% 범위에 0 이 없을 때만 한다(종목마다 말하면 여럿을 견주다 우연히 걸린다).
// (2026-12-24 11:05) 기준은 카드에서 고른 종목(QQQ · SOXX · 저장 종목)이다. holdwhat.js 가 기준 티커와 그 일봉을 넘겨준다.
// holdwhat.js 다음에 불러온다. holdwhat.js 가 window.hckPaint 를 부른다. 커넥터는 부르지 않는다. 글자는 textContent 로만. hckCalc 는 node 로 테스트할 수 있다.
const HCK = { hs: [5, 21], more: 50, few: 10, ok: 0.9 };   // hs = 견줄 거래일 수, more = 베타를 재는 252일 말고 더 있어야 하는 하루 등락 수, few = 판정에 필요한 겹치지 않는 횟수, ok = 치우침 범위를 낼 때 셀 수 있어야 하는 벌의 몫
// list = [{sym, rows, value}], base = QQQ 일봉, h = 거래일 수 → {h, n(견준 횟수), free(겹치지 않는 횟수), from, to, qLo, qHi, short: [자료가 짧은 종목], all, by: {티커: 값}} 또는 {short, n: 0}
// 값 = {beta, same, zero(평균 어긋남 %p), free(겹치지 않게 센 베타 쪽 평균), p90, dSame, dZero(기준선 − 베타 어긋남의 95% 범위), state, worst: {a, z, est, act}, side}
// side = {up, down}: 그쪽이 없으면 null, 있으면 {n, free, beta(평균 어긋남), est, act(평균 어림 · 평균 실제 %), diff(실제 − 어림 평균 %p)}. all 의 side 에는 {lo, hi, state: few | over(실제가 어림보다 위) | under(아래) | none} 도 있다
function hckCalc(list, base, h) {
  const node = typeof btrPair !== "function" && typeof require === "function", L = node ? require("./betaroll.js") : { btrPair, btrStat, btrBootIdx, btrRand, btrSeed, btrQ, BTR_BOOT }, W = node ? require("./holdwhat.js").HWI : HWI;
  const need = W.days + HCK.more, P = list.map(x => ({ sym: x.sym, value: x.value, p: L.btrPair(x.rows, base) })), short = P.filter(x => x.p.length < need).map(x => x.sym), use = P.filter(x => x.p.length >= need);
  if (!use.length) return { h, n: 0, short };
  // 모든 종목이 함께 가진 날의 종가로 하루 등락을 다시 만든다(내 보유를 같은 때끼리 더하려고)
  const close = r => { const o = {}; (r || []).forEach(x => { const d = x.d || x.date, c = x.c != null ? x.c : x.close; if (d && c > 0) o[d] = c; }); return o; };
  const cb = close(base), cs = use.map(x => close(list.find(y => y.sym === x.sym).rows)), days = Object.keys(cb).filter(d => cs.every(c => c[d] != null)).sort(), T = days.length - 1, n = T - W.days - h + 1; if (n < h) return { h, n: 0, short };
  const cols = use.map((x, k) => { const p = []; for (let i = 1; i <= T; i++) p.push({ a: cs[k][days[i]] / cs[k][days[i - 1]] - 1, b: cb[days[i]] / cb[days[i - 1]] - 1 }); return p; });
  const cut = v => Math.min(W.hi, Math.max(W.lo, v)), q = [], S = use.map(() => ({ est: [], act: [] }));
  for (let j = 0; j < n; j++) {
    const i = W.days + j, m = (cb[days[i + h]] / cb[days[i]] - 1) * 100; q.push(m);   // i = 베타를 잰 마지막 날(종가)
    use.forEach((x, k) => { const b = L.btrStat(cols[k], i - W.days, i).beta; S[k].est.push(cut((b || 0) * m)); S[k].act.push((cs[k][days[i + h]] / cs[k][days[i]] - 1) * 100); });
  }
  const tot = use.reduce((s, x) => s + x.value, 0), mix = key => q.map((_, j) => use.reduce((s, x, k) => s + x.value * S[k][key][j], 0) / tot);
  const series = [...S, { est: mix("est"), act: mix("act") }].map(s => ({ s, beta: s.est.map((e, j) => Math.abs(e - s.act[j])), same: s.act.map((a, j) => Math.abs(q[j] - a)), zero: s.act.map(Math.abs) }));
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, free = Math.floor((n - 1) / h) + 1, rnd = L.btrRand(L.btrSeed(days[0] + "|" + days[T] + "|" + h)), draws = series.map(() => [[], []]);
  const SD = [["up", m => m > 0], ["down", m => m < 0]].map(([key, is]) => ({ key, at: q.map((m, j) => (is(m) ? j : -1)).filter(j => j >= 0), on: q.map(is), bias: [] })), tail = series[use.length].s;   // tail = 내 보유
  for (let r = 0; r < L.BTR_BOOT; r++) { const idx = L.btrBootIdx(n, h, rnd); series.forEach((x, k) => { let u = 0, v = 0; for (const i of idx) { u += x.same[i] - x.beta[i]; v += x.zero[i] - x.beta[i]; } draws[k][0].push(u / n); draws[k][1].push(v / n); });
    SD.forEach(d => { let c = 0, u = 0; for (const i of idx) if (d.on[i]) { c++; u += tail.act[i] - tail.est[i]; } if (c >= h) d.bias.push(u / c); }); }
  const res = series.map((x, k) => {
    const rng = a => { a.sort((u, v) => u - v); return { lo: L.btrQ(a, 0.025), hi: L.btrQ(a, 0.975) }; }, dSame = rng(draws[k][0]), dZero = rng(draws[k][1]); let w = 0; x.beta.forEach((e, j) => { if (e > x.beta[w]) w = j; });
    return { beta: mean(x.beta), same: mean(x.same), zero: mean(x.zero), free: mean(x.beta.filter((_, j) => j % h === 0)), p90: L.btrQ(x.beta.slice().sort((u, v) => u - v), 0.9), dSame, dZero,
      state: free < HCK.few ? "few" : dSame.lo > 0 && dZero.lo > 0 ? "good" : dSame.hi < 0 || dZero.hi < 0 ? "bad" : "same", worst: { a: days[W.days + w], z: days[W.days + w + h], est: x.s.est[w], act: x.s.act[w] } };
  });
  SD.forEach(d => { d.free = 0; let last = -h; d.at.forEach(j => { if (j - last >= h) { d.free++; last = j; } }); });   // 그쪽에서 서로 겹치지 않게 고를 수 있는 횟수
  series.forEach((x, k) => { res[k].side = {}; SD.forEach(d => { const pick = a => mean(d.at.map(j => a[j])); res[k].side[d.key] = d.at.length ? { n: d.at.length, free: d.free, beta: pick(x.beta), est: pick(x.s.est), act: pick(x.s.act), diff: pick(x.s.act) - pick(x.s.est) } : null; }); });
  SD.forEach(d => { const o = res[use.length].side[d.key]; if (!o) return; const a = d.bias.sort((u, v) => u - v), ok = a.length >= L.BTR_BOOT * HCK.ok; o.lo = ok ? L.btrQ(a, 0.025) : null; o.hi = ok ? L.btrQ(a, 0.975) : null; o.state = d.free < HCK.few || !ok ? "few" : o.lo > 1e-9 ? "over" : o.hi < -1e-9 ? "under" : "none"; });
  const by = {}; use.forEach((x, k) => { by[x.sym] = res[k]; });
  return { h, n, free, from: days[W.days], to: days[T], qLo: Math.min(...q), qHi: Math.max(...q), short, all: res[use.length], by };
}
if (typeof module !== "undefined") module.exports = { HCK, hckCalc };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let open = false, h = HCK.hs[0], memoKey = "", memo = null, drawn = "";
  const st = document.createElement("style"), B = "#hwi .hck";
  st.textContent = B + "{border-top:1px solid var(--line);padding-top:4px;display:flex;flex-direction:column;gap:8px}" + B + " .hckh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;width:100%;padding:0;text-align:left;font-size:13.5px;font-weight:600;color:var(--ink)}" + B + " .hckh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hckb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}" + B + " .hckb button{min-height:44px;font-size:13px;border:1px solid var(--line);border-radius:10px;color:var(--ink)}" + B + " .hckb button[aria-pressed=true]{outline:2px solid var(--ma20);outline-offset:-2px}"
    + B + " td{padding:8px 0 8px 4px;text-align:right}" + B + " tbody tr:first-child th," + B + " tbody tr:first-child td{font-weight:600}"
    + B + " .hcks{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:10px}" + B + " .hcks h4{margin:0;font-size:13.5px;font-weight:600;color:var(--ink)}" + B + " td small{display:block;font-size:12px;font-weight:400;color:var(--soft)}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pp = n => n.toFixed(1) + "%p", pct = n => (Math.abs(n) < 0.05 ? "0%" : (n < 0 ? "\u2212" : "+") + Math.abs(n).toFixed(1) + "%"), gap = n => pct(n) + "p", day = d => +d.slice(2, 4) + "/" + +d.slice(5, 7) + "/" + +d.slice(8, 10);
  // box = 그릴 자리, had = [{sym, value}] (hsmGet 의 줄), base = 기준 티커, brows = 그 일봉(없으면 books 에서)
  window.hckPaint = function (box, had, base, brows) {
    const row = s => (typeof books === "undefined" ? [] : (books[s] || {}).rows || []), bq = brows || row(base), key = JSON.stringify([base, had.map(x => [x.sym, Math.round(x.value), row(x.sym).length]), bq.length, bq.length ? bq[bq.length - 1].d : ""]), all = key + open + h; if (all === drawn && box.firstChild) return; drawn = all;
    const at = box.contains(document.activeElement) ? document.activeElement.dataset.hck : null; box.textContent = ""; const again = () => window.hckPaint(box, had, base, brows);
    const head = el(box, "button", "hckh", "베타 어림이 지난 기록에서 맞았나"); head.type = "button"; head.dataset.hck = "open"; head.setAttribute("aria-expanded", String(open)); el(head, "i", "", open ? "접기" : "펼치기"); head.addEventListener("click", () => { open = !open; again(); });
    if (open) {
      const bar = el(box, "div", "hckb"); HCK.hs.forEach(k => { const b = el(bar, "button", "", "뒤 " + k + "거래일"); b.type = "button"; b.dataset.hck = String(k); b.setAttribute("aria-pressed", String(k === h)); b.addEventListener("click", () => { h = k; again(); }); });
      if (memoKey !== key + h) { memo = hckCalc(had.map(x => ({ sym: x.sym, rows: row(x.sym), value: x.value })), bq, h); memoKey = key + h; }
      const R = memo, say = (p, t) => p.appendChild(document.createTextNode(t)), bold = (p, t) => el(p, "b", "num", t), syms = R.n ? Object.keys(R.by).filter(s => s !== base) : [];
      if (!syms.length) el(box, "p", "hww", "견줄 만큼 일봉이 쌓인 종목이 없습니다(" + (HWI.days + HCK.more) + "개가 넘는 하루 등락이 필요).");
      else {
        const A = R.all, p = el(box, "p"); say(p, "지난 " + R.n + "번을 대 보니, 뒤 " + h + "거래일 동안 내 보유(지금 비중)의 실제 등락은 베타 어림과 평균 "); bold(p, pp(A.beta)); say(p, " 어긋났습니다. 열에 아홉은 "); bold(p, pp(A.p90)); say(p, " 안이었습니다.");
        const v = el(box, "p", A.state === "good" ? "" : "hww"); v.dataset.hckv = A.state;
        v.textContent = A.state === "few" ? "표본 부족: 서로 겹치지 않는 때가 " + R.free + "번뿐이라, 베타 어림이 나은지 판정하지 않습니다." : A.state === "good" ? "이 기간에는 '" + base + " 와 같은 %' · '그대로'라고 놓는 것보다 덜 어긋났습니다." : A.state === "bad" ? "이 기간에는 단순한 기준보다 더 어긋났습니다." : "단순한 기준보다 낫다고 할 수 없습니다(차이의 95% 범위에 0 이 들어 있음).";
        const t = el(box, "table"), hr = el(el(t, "thead"), "tr"), tb = el(t, "tbody"); t.setAttribute("aria-label", "뒤 " + h + "거래일 실제 등락과 평균 어긋남(%p)"); ["평균 어긋남", "베타로", base + " 와 같게", "그대로"].forEach(x => { el(hr, "th", "", x).scope = "col"; });
        [["내 보유", A], ...syms.map(s => [s, R.by[s]])].forEach(([s, x]) => { const tr = el(tb, "tr"); el(tr, "th", "", s).scope = "row"; [x.beta, x.same, x.zero].forEach(n => el(tr, "td", "num", pp(n))); });
        if (A.state !== "few") { const g = k => syms.filter(s => R.by[s].state === k), L = [["두 기준보다 덜 어긋남", g("good")], ["구분 안 됨", g("same")], ["기준보다 더 어긋남", g("bad")]].filter(x => x[1].length); el(box, "p", "", "종목별: " + L.map(x => x[0] + " " + x[1].join(", ")).join(" · ")); }
        const sd = el(box, "div", "hcks"); el(sd, "h4", "", base + " 가 오른 때와 내린 때로 나눠 보면");
        [["up", "오른 때"], ["down", "내린 때"]].forEach(([k, name]) => {
          const o = A.side[k], q = el(sd, "p"); q.dataset.hcks = k; if (!o) { say(q, name + "가 없었습니다."); return; }
          say(q, name + " " + o.n + "번: 내 보유는 평균 어림 "); bold(q, pct(o.est)); say(q, ", 실제 "); bold(q, pct(o.act)); say(q, ". ");
          say(q, o.state === "few" ? "표본 부족(겹치지 않게 " + o.free + "번)이라 한쪽으로 치우쳤는지 판정하지 않습니다." : o.state === "none" ? "한쪽으로 치우쳤다고 할 수 없습니다." : "실제가 어림보다 " + (o.state === "over" ? "높은" : "낮은") + " 쪽으로 치우쳤습니다(차이의 95% 범위 " + gap(o.lo) + " ~ " + gap(o.hi) + ").");
        });
        const u = el(sd, "table"), uh = el(el(u, "thead"), "tr"), ub = el(u, "tbody"); u.setAttribute("aria-label", base + " 가 오른 때와 내린 때의 평균 어긋남과 실제에서 어림을 뺀 값(%p)"); ["평균 어긋남", "오른 때", "내린 때"].forEach(x => { el(uh, "th", "", x).scope = "col"; });
        [["내 보유", A], ...syms.map(s => [s, R.by[s]])].forEach(([s, x]) => { const tr = el(ub, "tr"); el(tr, "th", "", s).scope = "row"; ["up", "down"].forEach(k => { const o = x.side[k], td = el(tr, "td", "num", o ? pp(o.beta) : "\u2014"); if (o) el(td, "small", "", "실제가 " + gap(o.diff)); }); });
        el(sd, "p", "hww", "작은 글씨는 실제에서 어림을 뺀 평균입니다. 내린 때에 \u2212 면 어림보다 더 내린 것입니다. 종목 하나하나는 우연히 치우쳐 보일 수 있어 판정하지 않았습니다.");
        const w = A.worst; el(box, "p", "", "가장 크게 빗나간 때: " + day(w.a) + " 종가 → " + day(w.z) + " 종가, 어림 " + pct(w.est) + " · 실제 " + pct(w.act));
        el(box, "p", "hww", "이 기간 " + base + " 의 " + h + "거래일 움직임은 " + pct(R.qLo) + " ~ " + pct(R.qHi) + " 였습니다. 이보다 큰 움직임에서 맞는지는 확인된 적이 없습니다. " + base + " 의 움직임을 미리 안다고 놓고 견준 것이라 주가를 맞힌 기록이 아닙니다.");
        el(box, "p", "hwf", "날마다 그 앞 " + HWI.days + "거래일로만 베타를 재고, " + base + " 가 뒤에 실제로 움직인 %를 곱해 견줬습니다(" + day(R.from) + " ~ " + day(R.to) + " 저장 종가, 배당 미반영)." + " " + R.n + "번은 서로 겹치며, 겹치지 않게 " + R.free + "번만 세면 내 보유의 평균 어긋남은 " + pp(A.free) + "입니다. 나은지는 " + h + "번씩 묶어 1,000번 다시 뽑은 95% 범위로 봤습니다. 종목들은 함께 움직여 서로 따로인 증거가 아니고, 견준 때가 " + day(R.from) + " 뒤뿐이라 앞으로도 같다는 뜻이 아닙니다.");
      }
      if (R.short.length) el(box, "p", "hww", "일봉이 짧아 뺀 종목: " + R.short.join(", ") + " ('내 보유'에서도 빼고 셈함)");
    }
    if (at) { const b = box.querySelector('[data-hck="' + at + '"]'); if (b) b.focus({ preventScroll: true }); }
  };
})();
