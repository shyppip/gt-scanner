// swapview.js — 관심종목 탭 "판 기록" 카드 안의 "판 돈으로 다시 산 것과 견주면" (2026-12-24 개발 작업).
// 판 기록(selllog.js)과 산 기록(buylog.js)을 날짜와 금액으로 짝지어, 판 종목을 그대로 뒀을 때와 실제로 다시 산 종목의 그 뒤 움직임을 같은 끝 날까지 견준다.
// 짝짓기: 판 날부터 win 일(달력) 안에 산 것에, 먼저 판 돈부터 산 돈만큼 댄다. 남은 판 돈은 짝이 없다. 산 돈이 정말 판 돈에서 나왔는지는 기록만으로 알 수 없다 — 화면에 그렇게 적는다(빼지 말 것).
// 판 종목은 실제 판 가격부터, 산 종목은 실제 산 가격부터, 둘 다 저장 종가가 함께 있는 마지막 날까지. 받은 지금 가격은 쓰지 않는다. 판 날과 산 날 사이는 현금(0%)으로 본다. 분할은 반영, 배당 · 환율 · 세금 · 비용은 넣지 않는다.
// 셈과 표시만 한다. 추천 · 순위 · 예측은 만들지 않는다. 커넥터·db 를 부르지 않고 글자는 textContent 로만. buylog.js · selllog.js 앞뒤 어디서 불러도 된다(그릴 때 selllog.js 의 paint 가 부름).
// 고른 기간은 이 기기 localStorage "sell-log-swap"(SWP_KEY)에 남고 mybackup.js BAK_PICKS 로 백업된다. swpMatch · swpCalc · swpSum 은 node 로 테스트할 수 있다.
const SWP_KEY = "sell-log-swap", SWP_WINS = [7, 30, 90], SWP_FEW = 20, SWP_SHOW = 6;   // FEW = 산 지 이보다 짧으면 기간이 짧다고 알림(거래일), SHOW = 처음에 보일 짝 수
function swpWin() { try { const v = +localStorage.getItem(SWP_KEY); return SWP_WINS.includes(v) ? v : SWP_WINS[0]; } catch (e) { return SWP_WINS[0]; } }
// 날짜와 금액으로만 짝짓기. sells = [{id, sym, d, t?, q, s}], buys = [{id, sym, d, q, p}], win = 며칠 안 → [{sell, buy, sold 판 날, amt 달러}] (산 날 순)
function swpMatch(sells, buys, win) {
  const day = d => Date.parse(d) / 86400000, by = (a, b) => (a.day !== b.day ? a.day - b.day : a.id < b.id ? -1 : 1);
  const S = sells.map(x => ({ x, id: x.id, day: day(x.t || x.d), left: x.q * x.s })).sort(by), out = [];
  buys.map(x => ({ x, id: x.id, day: day(x.d), left: x.q * x.p })).sort(by).forEach(b => {
    for (const s of S) { if (s.day > b.day || b.left < 0.01) break; if (s.left < 0.01 || b.day - s.day > win) continue; const amt = Math.min(s.left, b.left); s.left -= amt; b.left -= amt; out.push({ sell: s.x, buy: b.x, sold: s.x.t || s.x.d, amt }); }
  });
  return out;
}
// 짝마다 셈. rowsOf(sym) → 저장 일봉(옛날이 앞, 분할 조정, 장중 행 없음), splitsOf(sym) → [{date, ratio}]
// → 짝에 { end, days 산 뒤 거래일, own, got (%), diff(%p), ownUsd, gotUsd, same 같은 종목을 다시 삼, gone 그 뒤에 판 기록이 있음 } 또는 { why: "none" 시세 없음 | "wait" 산 뒤 종가가 아직 없음 }
function swpCalc(M, rowsOf, splitsOf, sells) {
  const cut = (sym, d) => (splitsOf(sym) || []).reduce((m, z) => (z && z.date > d && z.ratio > 0 ? m * z.ratio : m), 1);
  return M.map(m => {
    const A = rowsOf(m.sell.sym) || [], B = rowsOf(m.buy.sym) || [], o = Object.assign({ same: m.sell.sym === m.buy.sym }, m); if (!A.length || !B.length) return Object.assign(o, { why: "none" });
    const a = A[A.length - 1].d, b = B[B.length - 1].d, end = a < b ? a : b; if (end <= m.buy.d) return Object.assign(o, { why: "wait" });
    const last = R => { for (let i = R.length - 1; i >= 0; i--) if (R[i].d <= end) return R[i]; return null; }, za = last(A), zb = last(B); if (!za || !zb || za.d <= m.sold || zb.d <= m.buy.d) return Object.assign(o, { why: "wait" });
    const own = (za.c * cut(m.sell.sym, m.sold) / m.sell.s - 1) * 100, got = (zb.c * cut(m.buy.sym, m.buy.d) / m.buy.p - 1) * 100;
    return Object.assign(o, { end, days: B.filter(r => r.d > m.buy.d && r.d <= end).length, own, got, diff: got - own, ownUsd: m.amt * own / 100, gotUsd: m.amt * got / 100, gone: (sells || []).some(x => x.sym === m.buy.sym && (x.t || x.d) > m.buy.d) });
  });
}
// 요약. 0.05%p 안쪽은 "비슷"
function swpSum(C) {
  const L = C.filter(x => !x.why), add = k => L.reduce((t, x) => t + x[k], 0), amt = add("amt"), E = L.map(x => x.end).sort();
  return { n: L.length, miss: C.length - L.length, amt, ownUsd: add("ownUsd"), gotUsd: add("gotUsd"), own: amt ? add("ownUsd") / amt * 100 : 0, got: amt ? add("gotUsd") / amt * 100 : 0, up: L.filter(x => x.diff >= 0.05).length, down: L.filter(x => x.diff <= -0.05).length, few: L.filter(x => x.days < SWP_FEW).length, gone: L.filter(x => x.gone).length, end: [E[0], E[E.length - 1]] };
}
if (typeof module !== "undefined") module.exports = { swpMatch, swpCalc, swpSum, SWP_WINS };

// selllog.js 의 paint 가 부르는 두 함수. swpData = 셈(바뀐 것이 있는지 견주는 데도 쓴다), swpPaint = 그리기
// D = { sells 모든 판 기록, buys 산 기록, ids 지금 보는 판 기록의 id 묶음(해 · 볼 종목), splitsOf }
function swpData(D) {
  if (!D.buys.length || typeof books === "undefined") return null; const win = swpWin(), memo = {};
  const rowsOf = s => memo[s] || (memo[s] = ((books[s] || {}).rows || []).filter(r => r && !r.live && r.c > 0)), M = swpMatch(D.sells, D.buys, win).filter(m => D.ids.has(m.sell.id));
  return { win, sold: D.sells.filter(x => D.ids.has(x.id)).reduce((t, x) => t + x.q * x.s, 0), used: M.reduce((t, m) => t + m.amt, 0), C: swpCalc(M, rowsOf, D.splitsOf, D.sells) };
}
let swpAll = false;
function swpPaint(out, W, again) {
  if (!W) return;
  if (!document.getElementById("swpStyle")) { const st = document.createElement("style"); st.id = "swpStyle"; st.textContent = "#hslog #swpList li{grid-template-columns:minmax(0,1fr) auto}#hslog #swpList b{overflow-wrap:anywhere}"; document.head.appendChild(st); }
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const num = (v, k) => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k }), sign = (v, e) => (Math.abs(v) < e ? "" : v < 0 ? "\u2212" : "+"), usd = v => (Math.abs(v) < 0.005 ? "$0" : sign(v, 0) + "$" + num(v, 2)), pct = v => sign(v, 0.05) + num(v, 1) + "%", tone = v => (v > 0.004 ? "up" : v < -0.004 ? "down" : ""), md = d => d.slice(5).replace("-", "/"), ymd = d => d.slice(2).replace(/-/g, "/");
  const focus = q => { const n = document.querySelector(q); if (n) n.focus({ preventScroll: true }); }, S = swpSum(W.C);
  el(out, "h3", "", "판 돈으로 다시 산 것과 견주면").id = "swpHead";
  const lb = el(out, "label", "sgpick", "판 날부터"), se = el(lb, "select"); lb.id = "swpPick"; SWP_WINS.forEach(k => { const o = el(se, "option", "", k + "일 안에 산 것까지"); o.value = String(k); }); se.value = String(W.win);
  se.addEventListener("change", () => { try { localStorage.setItem(SWP_KEY, se.value); } catch (e) { /* 저장이 막히면 처음 값 그대로 */ } swpAll = false; again(); focus("#swpPick select"); });
  if (!W.C.length) { el(out, "p", "", "판 날부터 " + W.win + "일 안에 산 것이 \"산 기록\"에 없습니다."); return; }
  const u = el(out, "dl"), line = (k, t, c) => { const d = el(u, "div"); el(d, "dt", "", k); el(d, "dd", "num " + (c || ""), t); }; u.id = "swpSum"; u.setAttribute("aria-label", "판 돈으로 다시 산 것과 견주기");
  line("판 돈 가운데 다시 산 돈", "$" + num(W.used, 2) + " / $" + num(W.sold, 2));
  if (S.n) {
    line("팔지 않고 그대로 뒀다면", usd(S.ownUsd) + " (" + pct(S.own) + ")", tone(S.ownUsd)); line("실제로 다시 산 것은", usd(S.gotUsd) + " (" + pct(S.got) + ")", tone(S.gotUsd)); line("다시 산 것 \u2212 그대로 뒀다면", usd(S.gotUsd - S.ownUsd), tone(S.gotUsd - S.ownUsd)); line("다시 산 쪽이 높음 · 낮음", S.up + "건 · " + S.down + "건");
    el(out, "p", "", (S.end[0] === S.end[1] ? "" : md(S.end[0]) + " ~ ") + md(S.end[1]) + " 저장 종가까지입니다. 판 것은 실제 판 가격부터, 산 것은 실제 산 가격부터 셈했고 배당, 환율, 세금, 비용은 넣지 않았습니다. 지나고 나서 본 값이며 어느 쪽이 앞으로 더 낫다는 뜻이 아닙니다.");
    if (S.few) el(out, "p", "sgw", S.few + "건은 산 지 " + SWP_FEW + "거래일이 안 돼, 며칠의 우연으로도 차이가 크게 바뀝니다.");
    if (S.gone) el(out, "p", "", S.gone + "건은 산 종목을 그 뒤에 판 기록이 있습니다. 여기서는 계속 들고 있다고 놓고 셈했습니다.");
  }
  if (S.miss) el(out, "p", "sgw", S.miss + "건은 산 뒤의 저장 종가가 없거나 시세가 없는 종목이라 손익 셈에서 뺐습니다.");
  const L = W.C.slice().reverse(), list = el(out, "ul"); list.id = "swpList";
  (swpAll ? L : L.slice(0, SWP_SHOW)).forEach(x => {
    const li = el(list, "li"); el(li, "b", "", x.sell.sym + " → " + x.buy.sym + (x.same ? " (같은 종목)" : "")); el(li, "span", "num sgv " + (x.why ? "" : tone(x.diff)), x.why ? (x.why === "wait" ? "종가 기다림" : "시세 없음") : pct(x.diff) + "p");
    el(li, "small", "num", ymd(x.sold) + " 팖 · " + ymd(x.buy.d) + " 삼"); el(li, "small", "num sgv", "$" + num(x.amt, 2)); if (!x.why) el(li, "small", "num sgr", (x.same ? "그대로 뒀다면 " : x.sell.sym + " ") + pct(x.own) + " · " + (x.same ? "다시 산 것 " : x.buy.sym + " ") + pct(x.got));
  });
  if (L.length > SWP_SHOW) { const b = el(out, "button", "wbtn", swpAll ? "최근 " + SWP_SHOW + "건만 보기" : "짝 " + L.length + "건 모두 보기"); b.type = "button"; b.id = "swpMore"; b.addEventListener("click", () => { swpAll = !swpAll; again(); focus("#swpMore"); }); }
  el(out, "p", "sgf", "산 돈이 정말 판 돈에서 나왔는지는 기록만으로 알 수 없어, 날짜와 금액으로만 짝지었습니다(먼저 판 돈부터, 같은 날이면 판 것이 먼저라고 봄). 새로 넣은 돈으로 산 것도 섞일 수 있습니다. 판 날과 산 날 사이의 돈은 달러 현금으로 봅니다.");
}
