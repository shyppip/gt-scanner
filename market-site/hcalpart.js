// hcalpart.js — 관심종목 탭 "내 보유 손익 달력" 안의 "시장 몫과 종목 몫" (2026-12-25 개발 작업, 로드맵 S).
// 내 보유 전체의 하루 손익을 시장 몫(QQQ) · 반도체만의 몫(SOXX 가 나스닥과 따로 움직인 만큼) · 종목 몫으로 나눠, 보이는 달과 셈한 기간 전부의 합, 종목마다의 합, 날짜를 눌렀을 때 그날 값을 보인다.
// 비율은 차트 탭 · 비교 탭의 "셋으로"와 같은 함수(movesize.js mvpOne · mvpTriPairs, betaroll.js btrPair · btrStat)로 잰다. 베타는 늘 그날 앞 60거래일로만(뒷날 자료를 쓰지 않음). 셈을 여기 따로 만들지 않는다.
//   종목 하나의 그날 몫 = 전날 종가 보유 금액(parts[].prev) × 그 비율. 금액이라 날마다 · 종목마다 그냥 더하면 된다(% 처럼 이어 곱하지 않음).
//   사고판 영향 = 그날 손익 − 전날 보유 금액 × 그날 등락률(산 가격 → 종가, 종가 ↔ 판 가격의 차이). 시장 탓인지 나눌 수 없어 따로 둔다.
//   환율 몫(원화로 볼 때만) = 원화 손익 − 달러 손익 × 그날 환율. 나머지 몫은 그날 환율로 바꾼다.
//   못 나눈 몫 = 앞 60거래일이 모자라거나 그날 QQQ · SOXX 종가가 없어 나누지 못한 손익. 0 으로 숨기지 않고 까닭과 함께 적는다. 여섯을 더하면 달력의 손익과 같다.
// SOXX 종가를 못 읽으면 시장 몫과 종목 몫 둘로만 나누고 그렇게 적는다. 차트 탭에서 고른 기준(mvpRef.pick)은 읽지도 바꾸지도 않는다.
// 나눈 값은 산수일 뿐 원인이 아니다 — 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 커넥터 · db 를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만.
// movesize.js · betaroll.js · hcaldiv.js 뒤, holdcal.js 앞에 불러온다. hcpSplit · hcpMap · hcpSum · hcpTop 은 node 로 테스트할 수 있다. days 의 모양은 holdcal.js 의 hcaLog · hcaNow · hcaWon 참고.
const HCP_KEYS = ["mkt", "chip", "own", "trade", "fx", "none"];
// 한 종목의 짝(mvpTriPairs 또는 btrPair 결과) → Map(날짜 → {a, mkt, chip, own(비율), weak} | null 앞 거래일이 모자람)
function hcpSplit(P, one, stat, win) {
  const m = new Map(); P.forEach((x, t) => { const o = t >= win ? one(P.slice(t - win, t), x.a, x.b, stat, x.c) : null; m.set(x.d, o ? { a: o.a, mkt: o.mkt, chip: o.chip || 0, own: o.own, weak: !!o.weak } : null); }); return m;
}
// raw = 달러 days, days = 보이는 days(원화면 hcaWon 을 거친 것, 줄 순서가 같음), splitOf(sym) → 위 Map
// → days 와 같은 줄 수. 셈하지 않는 날(가진 것 없음 · 환율 없음)은 null, 나머지는 [{sym, mkt, chip, own, trade, fx, none, weak, why("" | "few" | "ref")}]
function hcpMap(raw, days, splitOf) {
  return days.map((x, i) => (x.pct == null ? null : raw[i].parts.map((q, j) => {
    const f = x.f1 || 1, r = { sym: q.sym, mkt: 0, chip: 0, own: 0, trade: 0, fx: x.f1 ? x.parts[j].usd - q.usd * f : 0, none: 0, weak: false, why: "" }, tr = q.buy > 0.005 || q.sell > 0.005;
    if (!(q.prev > 0)) { r.trade = q.usd * f; return r; }
    const M = splitOf(q.sym), o = M.get(x.d), rest = o ? q.usd - q.prev * o.a : 0;
    if (!o || !tr && Math.abs(rest) > Math.max(0.01, q.prev * 1e-6)) { r.none = q.usd * f; r.why = o === null ? "few" : "ref"; return r; }   // 뒤쪽: 앞 거래일이 달라 등락률이 맞지 않는 날
    const v = q.prev * f; r.mkt = v * o.mkt; r.chip = v * o.chip; r.own = v * o.own; r.trade = rest * f; r.weak = o.weak; return r;
  })));
}
const hcpZero = () => HCP_KEYS.reduce((o, k) => { o[k] = 0; return o; }, {});
// 줄 묶음 → {all: 몫마다 합, syms: [{sym, …몫마다 합, weak 마지막으로 나눈 날 기준, cut 나눈 날 수, why}] 손익 크기가 큰 것부터}
function hcpSum(L) {
  const all = hcpZero(), m = new Map();
  L.forEach(S => (S || []).forEach(r => { let o = m.get(r.sym); if (!o) { o = Object.assign({ sym: r.sym, weak: false, cut: 0, why: "" }, hcpZero()); m.set(r.sym, o); } HCP_KEYS.forEach(k => { all[k] += r[k]; o[k] += r[k]; }); if (r.mkt || r.chip || r.own) { o.cut++; o.weak = r.weak; } if (r.why) o.why = r.why; }));
  const tot = o => Math.abs(HCP_KEYS.reduce((a, k) => a + o[k], 0)); return { all, syms: [...m.values()].sort((a, b) => tot(b) - tot(a) || (a.sym < b.sym ? -1 : 1)) };
}
// 나눈 날들 가운데 세 몫 중 크기가 가장 큰 것이 무엇이었는지 센다 {n, mkt, chip, own}(크기가 같으면 앞의 것)
function hcpTop(L) {
  const r = { n: 0, mkt: 0, chip: 0, own: 0 }; L.forEach(S => { if (!S) return; const a = hcpSum([S]).all; if (!a.mkt && !a.chip && !a.own) return; r.n++; r[["mkt", "chip", "own"].reduce((p, k) => (Math.abs(a[k]) > Math.abs(a[p]) ? k : p))]++; }); return r;
}
if (typeof module !== "undefined") module.exports = { HCP_KEYS, hcpSplit, hcpMap, hcpSum, hcpTop };

let hcpKey = () => "", hcpNow = () => null, hcpDay = () => {}, hcpOut = () => null, hcpPaint = () => {};
if (typeof document !== "undefined" && typeof window !== "undefined" && window.mvpRef && typeof mvpOne === "function" && typeof btrPair === "function") (() => {
  let on = false, all = false, last = null, redo = () => {}, tri = false, sig = ""; const memo = new Map();
  const st = document.createElement("style"), B = "#hcpBox";
  st.textContent = B + "{display:flex;flex-direction:column;gap:8px}" + "#hcal " + B + " .cas>div{grid-template-columns:92px minmax(0,1fr) auto}" + B + " .seg{align-self:flex-start}" + B + " .seg button{min-height:40px}"
    + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px}" + B + " th," + B + " td{padding:8px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{color:var(--muted);font-size:11.5px;word-break:keep-all}" + B + " th:first-child{text-align:left}" + B + " th small{display:block;font-size:11px;font-weight:400;color:var(--ma5);word-break:keep-all}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const box = document.createElement("div"); box.id = "hcpBox";   // 다시 그려도 같은 칸을 쓴다("찾기"가 자리를 맞추는 동안 바뀌지 않게)
  const names = won => [["mkt", "시장 몫"], ["chip", "반도체만의 몫"], ["own", "종목 몫"], ["trade", "사고판 영향"], ["fx", "환율 몫"], ["none", "못 나눈 몫"]].filter(x => won || x[0] !== "fx"), small = won => (won ? 0.5 : 0.005);
  const chipOf = () => mvpRef.rows(MVP.chip), rowsQ = () => (books[MVP.ref] || {}).rows || [];
  // 다시 그릴지 정하는 값. 카드가 펼쳐져 있을 때만 SOXX 종가를 읽기 시작한다(mvpRef 가 한 번만 읽음)
  hcpKey = (open, done) => {
    if (!open) return ""; redo = done; if (!on) { on = true; mvpRef.on(() => redo()); }
    const C = chipOf(), z = C[C.length - 1] || {}; return [mvpRef.state(), C.length, z.d, z.c, all];
  };
  // 아직 읽는 중이면 null. 종목마다 나눈 비율은 일봉이 바뀔 때까지 기억한다
  hcpNow = (raw, days, rowsOf) => {
    const C = chipOf(), Q = rowsQ(); if (!on || !Q.length || !C.length && mvpRef.state() !== "bad") return null; tri = C.length > 0;
    const end = R => { const z = R[R.length - 1] || {}; return [R.length, z.d, z.c].join("|"); }, s = end(Q) + "/" + end(C); if (s !== sig) { memo.clear(); sig = s; }
    return last = hcpMap(raw, days, sym => { const R = rowsOf(sym) || [], k = end(R), o = memo.get(sym); if (o && o.k === k) return o.m; const m = hcpSplit(tri ? mvpTriPairs(R, Q, C, btrPair) : btrPair(R, Q), mvpOne, btrStat, MVP.win); memo.set(sym, { k, m }); return m; });
  };
  // "손익 달력 내보내기"(hcalexport.js)에 넘길 것: 나눈 값 · 셋으로 나눴는지 · 더하는 함수
  hcpOut = PT => (PT && PT === last ? { map: PT, tri, sum: hcpSum } : null);
  // 누른 날짜 칸에 그날의 몫을 적는다. row 는 holdcal.js 의 한 줄 그리기
  hcpDay = (PT, days, d, row, gain, tone, won) => {
    const S = PT && PT[days.findIndex(x => x.d === d)]; if (!S || !S.length) return; const a = hcpSum([S]).all; if (!a.mkt && !a.chip && !a.own) return;
    names(won).forEach(([k, t]) => { if (k === "fx" || k === "chip" && !tri || (k === "trade" || k === "none") && Math.abs(a[k]) < small(won)) return; row("나눠 보면 · " + t, gain(a[k]), tone(a[k])); });
  };
  // U = {gain, tone, cell(좁은 칸에 넣을 짧은 금액), mode, won}, cur = 달력에 보이는 달
  hcpPaint = (out, days, PT, cur, U) => {
    if (!on) return; const bad = mvpRef.state() === "bad"; box.textContent = ""; out.appendChild(box); box.dataset.ready = PT || bad ? "1" : ""; el(box, "h3", "", "시장 몫과 종목 몫");
    if (!PT) { el(box, "p", "", "SOXX 종가를 읽는 중입니다."); return; }
    const g = el(box, "div", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "더할 기간"); [["", (+cur.slice(5)) + "월만"], ["1", "셈한 기간 전부"]].forEach(([v, t]) => { const b = el(g, "button", "", t); b.type = "button"; b.dataset.hcp = v; b.setAttribute("aria-pressed", String(!!v === all)); });
    const at = days.map((x, i) => i).filter(i => PT[i] && (all || days[i].d.slice(0, 7) === cur)), L = at.map(i => PT[i]), S = hcpSum(L), T = hcpTop(L), put = (p, t) => p.appendChild(document.createTextNode(t)), b = (p, v) => el(p, "b", "num " + U.tone(v), U.gain(v));
    if (!at.length) { el(box, "p", "", "이 달에는 셈한 날이 없습니다."); return; }
    const p = el(box, "p"); p.id = "hcpAll"; put(p, days[at[0]].d.slice(2).replace(/-/g, "/") + " ~ " + days[at[at.length - 1]].d.slice(2).replace(/-/g, "/") + " 손익 "); b(p, at.reduce((a, i) => a + days[i].usd, 0)); put(p, ", 나눠 보면");
    const K = names(U.won).filter(([k]) => (k === "mkt" || k === "own" || k === "chip" && tri || Math.abs(S.all[k]) >= small(U.won))), top = Math.max(...K.map(([k]) => Math.abs(S.all[k]))), q = el(box, "div", "cas"); q.id = "hcpBars";
    K.forEach(([k, t]) => { const v = S.all[k], r = el(q, "div"); el(r, "span", "", t); const w = el(el(r, "i"), "u", v > 0 ? "u" : "d"); w.style.width = (top > 0 ? Math.abs(v) / top * 100 : 0) + "%"; el(r, "span", "num " + U.tone(v), U.gain(v)); });
    if (T.n) el(box, "p", "", "나눈 " + T.n + "일 가운데 가장 컸던 것이 시장 몫인 날 " + T.mkt + "일" + (tri ? " · 반도체만의 몫인 날 " + T.chip + "일" : "") + " · 종목 몫인 날 " + T.own + "일. 산수로 나눈 값일 뿐 움직인 원인은 아닙니다.");
    const R = S.syms.filter(x => x.cut);
    if (R.length) {
      const t = el(box, "table"); t.id = "hcpSyms"; t.setAttribute("aria-label", "종목마다 나눈 손익"); const h = el(el(t, "thead"), "tr"); ["종목", "시장 몫"].concat(tri ? ["반도체만의 몫"] : [], "종목 몫").forEach(x => { el(h, "th", "", x).scope = "col"; });
      const tb = el(t, "tbody"); R.forEach(x => { const r = el(tb, "tr"), n = el(r, "th", "", x.sym); n.scope = "row"; if (tri && x.weak) el(n, "small", "", "관련 약함"); ["mkt"].concat(tri ? ["chip"] : [], "own").forEach(k => el(r, "td", "num " + U.tone(x[k]), U.cell(x[k]))); });
      if (tri && R.some(x => x.weak)) el(box, "p", "caw", "'관련 약함'은 마지막으로 나눈 날에 그 종목이 반도체만의 움직임을 따라갔다고 말하기 어려웠다는 뜻입니다. 그 종목의 반도체만의 몫은 뜻이 약합니다.");
    }
    const no = w => S.syms.filter(x => x.why === w).map(x => x.sym).join(", "), few = no("few"), ref = no("ref");
    if (few) el(box, "p", "caw", "못 나눈 몫: 앞 거래일이 " + MVP.win + "일이 안 되던 날이 있는 종목 " + few + "."); if (ref) el(box, "p", "caw", "못 나눈 몫: " + (tri ? "QQQ 나 SOXX" : "QQQ") + " 종가와 날짜가 맞지 않던 날이 있는 종목 " + ref + ".");
    if (!tri) el(box, "p", "caw", "SOXX 종가를 읽지 못해 반도체만의 몫을 떼지 못했습니다. 종목 몫에 섞여 있습니다. 화면을 다시 열면 다시 읽습니다.");
    el(box, "p", "caf", "시장 몫은 나스닥 100(QQQ)과 함께 움직인 만큼, " + (tri ? "반도체만의 몫은 반도체 ETF(SOXX)가 나스닥과 따로 움직인 만큼을 따라간 것, " : "") + "종목 몫은 그 나머지입니다. 종목마다 그날 앞 " + MVP.win + "거래일로 잰 베타를 전날 보유 금액에 곱했습니다." + (S.all.trade && K.some(x => x[0] === "trade") ? " 사고판 영향은 산 가격이나 판 가격이 그날 종가와 달랐던 만큼입니다." : "") + " 모두 더하면 위 손익과 같습니다(반올림으로 끝자리가 다를 수 있음). 지난 기록일 뿐 앞으로를 뜻하지 않습니다." + (U.mode === "now" ? " 지금 주식 수를 그때도 갖고 있었다고 놓은 값입니다." : ""));
  };
  box.addEventListener("click", e => { const b = e.target.closest("[data-hcp]"); if (!b) return; all = !!b.dataset.hcp; redo(); const f = box.querySelector('[data-hcp="' + (all ? "1" : "") + '"]'); if (f) f.focus({ preventScroll: true }); });
})();
