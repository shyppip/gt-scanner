// symcost.js — 관심종목 탭 "판 것과 남은 것, 모두 합치면" 카드 안 "수수료 · 환전 비용까지 빼 보기" (2026-12-24 개발 작업).
// symsum.js 의 합계(tsmCalc)에서 산 것 · 판 것마다 든 비용과, 남은 것을 지금 가격에 모두 판다면 더 들 비용을 뺀다. 비율은 차트 탭 "사고팔 때 드는 비용" 칸에 적은 것(window.slpRates)을 그릴 때 읽기만 한다.
//   살 때: 수수료 = 산 돈 × b, 환전 = (산 돈 + 수수료) × s. 팔 때: 수수료 = 판 돈 × f, 환전 = (판 돈 − 수수료) × s. 한 건의 셈은 selllog.js slgCost · holdsell.js slpCost 와 같다
//   과거 비용(past)은 이미 든 것, 앞으로의 비용(next)은 지금 모두 판다고 놓은 것이라 따로 보인다. 분할은 돈(주 수 × 가격)을 바꾸지 않으므로 반영할 것이 없다
//   원화는 그 거래의 환율(남은 것은 지금 환율). tsmCalc 가 원화를 비운 종목은 여기서도 비운다. 세금은 넣지 않는다("판 기록" · "지금 모두 판다면 세금은" 카드의 몫)
// 2026-12-24: "판 돈을 달러로 두고 다시 샀다면"(scfKeep) — 위 셈은 거래마다 환전했다고 놓은 것이라, 판 돈이 있으면 그 달러로 먼저 사고 모자란 만큼만 환전했다고 놓은 셈과 나란히 견준다. 계좌 전체의 셈이라 종목마다 나누지 않는다.
// 켠 상태는 localStorage "sym-sum-fee"(처음 값 끔). 끄면 카드 · 내보내기가 예전과 같다. 수수료율을 지어내거나 미리 넣어 두지 않는다. 추천 · 예측을 만들지 않는다(고정 규칙 1-6). 커넥터 · db 를 부르지 않는다. 글자는 textContent 로만.
// symdiv.js 다음, sumexport.js · symsum.js 앞에 불러온다. symsum.js 의 paint 가 scfPaint 를 부른다. scfCalc 는 node 로 테스트할 수 있다.
const SCF_FEE = "sym-sum-fee";
// R = tsmCalc 결과(같은 buys · sells 로 셈한 것), fxOn(날짜) → 환율 또는 null, F = 지금 환율 또는 null, c = {b, f, s} 살 때 · 팔 때 수수료와 환전 비율(%)
// → {list: [{sym, past, next 달러, fee 그 가운데 매매수수료, ex 환전 비용, net 합계 − past − next, won 비용 뺀 원화 또는 null}], sum: {past, next, fee, ex, net, won 모두 알 때만, flip 비용을 빼면 이익이 남지 않는 종목}} 또는 null
function scfCalc(R, buys, sells, fxOn, F, c) {
  if (!R || !R.list.length || ![c.b, c.f, c.s].every(v => typeof v === "number" && isFinite(v) && v >= 0 && v < 100)) return null;
  const list = R.list.map(o => {
    const x = { sym: o.sym, past: 0, next: 0, fee: 0, ex: 0, net: 0, won: o.won };
    const add = (k, usd, sell, fx) => { const fee = usd * (sell ? c.f : c.b) / 100, ex = (sell ? usd - fee : usd + fee) * c.s / 100; x[k] += fee + ex; x.fee += fee; x.ex += ex; x.won = x.won == null || !(fx > 0) ? null : x.won - (fee + ex) * fx; };
    const B = o.src === "log" ? buys.filter(y => y.sym === o.sym) : [], first = B.reduce((m, y) => (y.d < m ? y.d : m), "9999");
    B.forEach(y => add("past", y.q * y.p, false, y.f || fxOn(y.d)));
    sells.filter(y => y.sym === o.sym).forEach(y => {
      add("past", y.q * y.s, true, y.sf || fxOn(y.d));
      if (o.src !== "log" || (y.t || y.d) < first) add("past", y.q * y.b, false, y.bf);   // 산 기록에 없는 몫은 판 기록에 적힌 산 단가로
    });
    if (o.left != null) { if (o.src !== "log") add("past", o.qty * o.avg, false, null); add("next", o.qty * o.px, true, F); }
    x.net = o.sum - x.past - x.next; return x;
  });
  const sum = k => list.reduce((t, x) => t + x[k], 0);
  return { list, sum: { past: sum("past"), next: sum("next"), fee: sum("fee"), ex: sum("ex"), net: sum("net"), won: list.some(x => x.won == null) ? null : sum("won"), flip: list.filter((x, i) => R.list[i].sum >= 0.005 && x.net <= 0).map(x => x.sym) } };
}
// 판 돈을 달러로 두고 다시 산 경우. 날짜 순서로 가며 판 돈(수수료 뺀 뒤)을 모아 두고, 살 때 그 돈을 먼저 쓴다. 같은 날이면 판 것을 먼저 본다
//   산 날을 모르는 몫(보유 칸, 산 기록에 없는 판 것의 산 단가)은 모두 환전한 것으로 둔다. 매매수수료는 두 셈이 같고, 셈에서 뺀 종목(R.skip)의 돈은 어느 쪽에도 없다. 배당으로 받은 달러는 넣지 않는다
// → {used 다시 쓴 달러, cash 남아 있다고 본 달러, all · turn 환전한 돈(거래마다 · 달러로 두고), ex · exKeep 환전 비용, cost · costKeep 수수료까지 모두, net · netKeep 비용 뺀 합계} 또는 null
function scfKeep(R, buys, sells, c) {
  const C = scfCalc(R, buys, sells, () => null, null, c); if (!C) return null;
  const E = []; let undated = 0, rest = 0, inn = 0, got = 0, cash = 0, used = 0;
  R.list.forEach(o => {
    const log = o.src === "log", B = log ? buys.filter(y => y.sym === o.sym) : [], first = B.reduce((m, y) => (y.d < m ? y.d : m), "9999");
    B.forEach(y => E.push([y.d, 1, y.q * y.p * (1 + c.b / 100)]));
    sells.filter(y => y.sym === o.sym).forEach(y => { const d = y.t || y.d; E.push([d, 0, y.q * y.s * (1 - c.f / 100)]); if (!log || d < first) undated += y.q * y.b * (1 + c.b / 100); });
    if (o.left != null) { if (!log) undated += o.qty * o.avg * (1 + c.b / 100); rest += o.qty * o.px * (1 - c.f / 100); }
  });
  E.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).forEach(([, buy, v]) => { if (!buy) { cash += v; got += v; return; } const u = Math.min(cash, v); cash -= u; used += u; inn += v; });
  const all = undated + inn + got + rest, turn = all - 2 * used, exKeep = turn * c.s / 100, S = C.sum, save = S.ex - exKeep;
  return { used, cash, all, turn, ex: S.ex, exKeep, cost: S.past + S.next, costKeep: S.past + S.next - save, net: S.net, netKeep: S.net + save };
}
if (typeof module !== "undefined") module.exports = { SCF_FEE, scfCalc, scfKeep };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let on = false, redraw = null; try { on = localStorage.getItem(SCF_FEE) === "1"; } catch (e) { /* 처음 값(빼지 않음) */ }
  const css = document.createElement("style"); css.textContent = "#scfRow{display:flex;align-items:center;gap:8px;min-height:44px;font-size:13px;cursor:pointer}#scfRow input{width:20px;height:20px;min-height:0;margin:0;accent-color:var(--up)}#htsm .scfgo{align-self:flex-start}#htsm #scfKeep th:first-child{width:32%}"; document.head.appendChild(css);
  // 체크 칸은 하나를 만들어 두고 카드를 다시 그릴 때마다 옮겨 놓는다
  const row = document.createElement("label"), box = document.createElement("input"), word = document.createElement("span"); row.id = "scfRow"; box.type = "checkbox"; box.id = "scfFee"; box.checked = on; word.textContent = "수수료 · 환전 비용까지 빼 보기"; row.append(box, word);
  box.addEventListener("change", () => { on = box.checked; try { localStorage.setItem(SCF_FEE, on ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } if (redraw) redraw(); box.focus({ preventScroll: true }); });
  // 카드가 다시 그려야 하는지 가리는 값: 켰는지와 지금 적어 둔 비율
  window.scfKey = () => (on && typeof window.slpRates === "function" ? JSON.stringify(window.slpRates()) : "");
  // out = 놓을 자리, R = tsmCalc 결과, d = {buys, sells, fxOn, F 지금 환율, redraw}, W = symsum.js 의 글자 만들기 {el, gain, won, tone}, D = tdvPaint 가 돌려준 배당
  // → {C: scfCalc 결과, c 비율, blank 비운 칸 이름, keep: scfKeep 결과(다시 쓴 돈이 있을 때만)}(합계 내보내기가 쓴다) 또는 null
  window.scfPaint = function (out, R, d, W, D) {
    if (typeof window.slpRates !== "function") return null;
    const { el, gain, won, tone } = W; redraw = d.redraw; out.appendChild(row); if (!on) return null;
    const F = window.slpRates(), C = F.none || F.bad ? null : scfCalc(R, d.buys, d.sells, d.fxOn, d.F, F.c);
    el(out, "h3", "", "비용까지 빼면");
    if (!C) {
      el(out, "p", "tsw", F.bad ? "차트 탭 \"사고팔 때 드는 비용\" 칸에 적은 비율을 먼저 확인해 주세요(0~10 사이 숫자)." : "수수료율이 아직 없습니다. 차트 탭 \"사고팔 때 드는 비용\" 칸에 쓰는 증권사의 비율을 한 번 적으면 여기에 쓰입니다.");
      if (typeof window.qfGo === "function") { const b = el(out, "button", "wbtn scfgo", "수수료 적으러 가기"); b.type = "button"; b.addEventListener("click", () => window.qfGo("chart:사고팔 때 드는 비용")); }
      return null;
    }
    const S = C.sum, c = F.c, r2 = v => +v.toFixed(4) + "%", less = v => (v < 0.005 ? "$0" : gain(-v)), plain = v => gain(v).replace(/^\+/, ""), left = R.list.some(o => o.left != null), sold = R.list.some(o => o.sold != null), p = el(out, "p"), put = t => p.appendChild(document.createTextNode(t)), V = D && D.state === "ok" && D.V && D.V.sum.n ? D.V : null;
    p.id = "scfTop"; put("지금까지 든 비용은 "); el(p, "b", "num", plain(S.past)); if (left) { put(", 남은 것을 지금 모두 판다면 더 들 비용은 "); el(p, "b", "num", plain(S.next)); }
    put("입니다. " + (left ? "둘 다" : "이것을") + " 빼면 합계는 "); el(p, "b", "num " + tone(S.net), gain(S.net)); put(S.won == null ? "입니다." : "(" + won(S.won) + ")입니다."); if (V) { put(" 받은 배당까지 더하면 "); el(p, "b", "num " + tone(S.net + V.sum.net), gain(S.net + V.sum.net)); put("입니다."); }
    const t = el(out, "table"); t.id = "scfTable"; t.setAttribute("aria-label", "종목마다 비용과 비용을 뺀 손익(달러)"); const h = el(el(t, "thead"), "tr"); ["종목", "든 비용"].concat(left ? ["팔 때 비용"] : [], "비용 뺀 합계").forEach(x => { el(h, "th", "", x).scope = "col"; });
    const line = (to, name, x, w) => { const tr = el(to, "tr"); el(tr, "th", "", name).scope = "row"; el(tr, "td", "num", less(x.past)); if (left) el(tr, "td", "num", less(x.next)); const e = el(tr, "td", "num " + tone(x.net), gain(x.net)); if (w != null) el(e, "small", "num", won(w)); };
    const tb = el(t, "tbody"); C.list.forEach(x => line(tb, x.sym, x, x.won)); if (C.list.length > 1) line(el(t, "tfoot"), "모두", S, S.won);
    el(out, "p", "", "비용 " + plain(S.past + S.next) + " 가운데 매매수수료 " + plain(S.fee) + "(살 때 " + r2(c.b) + " · 팔 때 " + r2(c.f) + "), 환전 비용 " + plain(S.ex) + "(한 번에 " + r2(c.s) + ").");
    if (S.flip.length) el(out, "p", "tsw", "이익이지만 비용을 빼면 남지 않는 종목: " + S.flip.join(", ") + ".");
    if (F.blank.length) el(out, "p", "tsw", F.blank.join(" · ") + " 칸이 비어 0%로 놓았습니다.");
    const K = c.s > 0 && sold ? scfKeep(R, d.buys, d.sells, c) : null;
    if (K && K.used >= 0.005) {
      el(out, "h3", "", "판 돈을 달러로 두고 다시 샀다면"); const q = el(out, "p"), say = x => q.appendChild(document.createTextNode(x)); q.id = "scfKeepTop";
      say("판 돈 가운데 "); el(q, "b", "num", plain(K.used)); say("로 다시 샀다고 보면 환전 비용이 "); el(q, "b", "num", plain(K.ex - K.exKeep)); say(" 줄어, 비용 뺀 합계는 "); el(q, "b", "num " + tone(K.netKeep), gain(K.netKeep)); say("입니다.");
      const k = el(out, "table"); k.id = "scfKeep"; k.setAttribute("aria-label", "거래마다 환전했을 때와 달러로 두고 다시 샀을 때의 비용(달러)"); const kh = el(el(k, "thead"), "tr"); ["", "거래마다 환전", "달러로 두고"].forEach(x => { el(kh, "th", "", x).scope = "col"; });
      const kb = el(k, "tbody"), pair = (name, a, b, f) => { const tr = el(kb, "tr"); el(tr, "th", "", name).scope = "row"; [a, b].forEach(v => el(tr, "td", "num " + (f === gain ? tone(v) : ""), f(v))); };
      pair("환전한 돈", K.all, K.turn, plain); pair("환전 비용", K.ex, K.exKeep, plain); pair("비용 모두", K.cost, K.costKeep, plain); pair("비용 뺀 합계", K.net, K.netKeep, gain);
      el(out, "p", "", "날짜 순서대로 판 돈을 먼저 쓰고 모자란 만큼만 환전했다고 놓았습니다. 같은 날이면 먼저 팔고 산 것으로 봅니다." + (K.cash >= 0.005 ? " 다시 쓰지 않은 판 돈 " + plain(K.cash) + "" + (left ? "와 남은 것을 판 돈은" : "는") : left ? " 남은 것을 판 돈은" : "") + (K.cash >= 0.005 || left ? " 마지막에 한 번 원화로 바꾸는 셈입니다." : "") + (R.list.some(o => o.src !== "log" || o.early) ? " 산 날을 모르는 몫은 모두 환전한 것으로 두었습니다." : "") + " 받은 배당으로 산 것은 가리지 않았고, 원화 손익은 달러를 들고 있던 동안의 환율까지 얽혀 셈하지 않았습니다.");
    } else if (K) el(out, "p", "", "판 돈으로 다시 산 기록이 없어, 달러로 두었다고 보아도 환전 비용은 같습니다.");
    el(out, "p", "tsf", "지금 적어 둔 비율을 모든 기록에 똑같이 쓰고, 살 때마다" + (sold || left ? "와 팔 때마다" : "") + " 환전했다고 보고 셈했습니다. " + (K ? "판 돈을 달러로 두고 다시 샀는지는 기록으로 알 수 없습니다. " : "달러를 그대로 두고 다시 샀다면 실제 환전 비용은 더 적습니다. ") + "산 단가에 수수료가 이미 들어 있으면 살 때 수수료가 겹쳐 빠집니다. 실제로 낸 돈은 증권사 거래 내역을 보세요. 세금은 빼지 않았습니다.");
    return { C, c, blank: F.blank, keep: K && K.used >= 0.005 ? K : null };
  };
})();
