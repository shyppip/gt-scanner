// hcaldiv.js — 관심종목 탭 "내 보유 손익 달력" 안의 "배당락이 있던 날" (2026-12-25 개발 작업, 로드맵 J).
// 달력 칸에 ○ 표(들고 있던 종목의 배당락일), 날짜를 누르면 그날 몫의 배당, 아래에 셈한 기간의 배당을 더하면 손익이 얼마인지.
// 달력의 손익은 종가로만 셈해서 배당이 빠져 있다. 배당락일에는 보통 배당만큼 주가가 낮게 시작하므로, 그날 손익은 배당만큼 나쁘게 보일 수 있다. 달력의 합 자체는 바꾸지 않는다.
// 배당 = 배당락일 앞 종가 때 들고 있던 주식 수 × 주당 배당금(data/dividends.json, 회사가 발표한 것만). 주식 수는 days 의 parts[].prev ÷ 앞 종가로 되짚고, 배당금이 분할을 조정하지 않은 값이라 배당락 뒤에 분할이 있으면 그 비율로 나눈다.
//   받을 자격은 symdiv.js 의 tdvCalc 와 같다(배당락 당일에 사면 못 받고, 당일에 팔면 받는다). tdvCalc 는 지급일 기준 "받은 돈", 여기는 배당락일 기준이라 합이 다를 수 있다(지급 전인 것도 여기에는 들어감).
//   원화로 볼 때는 배당락일 환율로 바꾼다. 환율을 모르는 날(nofx)은 달력 합에서도 빠지므로 여기서도 뺀다.
// 자료가 없는 종목은 0 으로 채우지 않고 이름을 적는다. 다음 배당 예측 · 배당이 많은 종목 추천을 만들지 않는다(고정 규칙 1-6). 커넥터 · db 를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만.
// holddiv.js(HDVD_TAX) · hcalevt.js 뒤, holdcal.js 앞에 불러온다. hcdMap · hcdSum 은 node 로 테스트할 수 있다. days 의 모양은 holdcal.js 의 hcaLog · hcaNow · hcaWon 참고.
const HCD_SHOW = 8, HCD_FULL = 8;   // FULL: dividends.json 이 종목마다 담는 최대 건수. 꽉 찼으면 더 옛날 배당이 잘려 있을 수 있다
// raw = 달러 days(hcaLog · hcaNow), days = 화면에 보이는 days(원화면 hcaWon 을 거친 것, 줄 순서가 같음), rowsOf(sym) → 저장 일봉(옛날이 앞), splitsOf(sym) → [{date, ratio}]
// → {map: Map(배당락일 → [{sym, ps 주당 달러, q 그날 단위의 주식 수, usd 세전(보이는 돈)}]), unk: [배당 자료가 없는 종목], lost: [{sym, d}] 앞쪽 배당이 잘렸을 수 있는 종목}
function hcdMap(raw, days, div, rowsOf, splitsOf) {
  const map = new Map(), T = div && div.symbols || {}, zero = div && Array.isArray(div.checked_none) ? div.checked_none : [], unk = [], lost = [], first = new Map(); if (!raw.length) return { map, unk, lost };
  raw.forEach(x => x.parts.forEach(q => { if (q.prev > 0 && !first.has(q.sym)) first.set(q.sym, x.d); }));   // 앞 종가부터 들고 있던 첫날
  const at = new Map(raw.map((x, i) => [x.d, i]));
  [...first.keys()].sort().forEach(sym => {
    const S = T[sym]; if (!S || !Array.isArray(S.history)) { if (!zero.includes(sym)) unk.push(sym); return; }
    const H = S.history.filter(h => h && typeof h.ex === "string" && h.amount > 0), old = H.reduce((m, h) => (h.ex < m ? h.ex : m), "9999"), rows = rowsOf(sym) || [], Z = (splitsOf(sym) || []).filter(z => z && z.ratio > 0);
    if (H.length >= HCD_FULL && first.get(sym) < old) lost.push({ sym, d: old });
    H.forEach(h => {
      const i = at.get(h.ex); if (i == null || days[i].nofx) return; const p = raw[i].parts.find(q => q.sym === sym); if (!p || !(p.prev > 0)) return;
      let c = 0; for (const r of rows) { if (r.d < h.ex) { if (!r.live && r.c > 0) c = r.c; } else break; } if (!c) return;
      const q = Math.round(p.prev / c / Z.reduce((m, z) => (z.date > h.ex ? m * z.ratio : m), 1) * 1e6) / 1e6, usd = q * h.amount * (days[i].f1 || 1);
      if (!map.has(h.ex)) map.set(h.ex, []); map.get(h.ex).push({ sym, ps: h.amount, q, usd });
    });
  });
  return { map, unk, lost };
}
// 날짜들(L = days 의 일부)의 배당 합과 건수
function hcdSum(L, map) { let n = 0, usd = 0; L.forEach(x => (map.get(x.d) || []).forEach(e => { n++; usd += e.usd; })); return { n, usd }; }
if (typeof module !== "undefined") module.exports = { hcdMap, hcdSum };

let hcdKey = () => "", hcdNow = () => null, hcdDay = () => {}, hcdPaint = () => {};
if (typeof document !== "undefined" && typeof window !== "undefined") (() => {
  let on = false, div = null, bad = false, more = false, redo = () => {}; const TAX = typeof HDVD_TAX === "number" ? HDVD_TAX : 0.15;
  const st = document.createElement("style"), B = "#hcal ";
  st.textContent = B + ".cac var," + B + ".cal var{width:7px;height:7px;border:1.5px solid var(--vwap);border-radius:50%;box-sizing:border-box;display:inline-block}" + B + ".cac var{position:absolute;top:4px;left:4px}" + B + ".cac q+var{left:12px}"
    + "#hcdBox{display:flex;flex-direction:column;gap:8px}#hcdBox .hdl{display:flex;flex-direction:column;border-top:1px solid var(--line)}#hcdBox .hdl button[data-hcd]{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;min-height:48px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px;text-align:left}#hcdBox .hdl small{display:block;font-size:12px;color:var(--soft);font-weight:400}#hcdBox .hdl button[data-hcd]>:last-child{text-align:right}#hcdBox .wbtn{align-self:flex-start;min-height:40px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const box = document.createElement("div"); box.id = "hcdBox";   // 다시 그려도 같은 칸을 쓴다("찾기"가 자리를 맞추는 동안 바뀌지 않게)
  const share = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", per = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 5 });
  // 다시 그릴지 정하는 값. 카드가 펼쳐져 있을 때만 읽기 시작한다
  hcdKey = (open, done) => {
    redo = done; if (open && !on) { on = true; (async () => { const r = await fetch("data/dividends.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.symbols) throw new Error("모양"); div = j; })().catch(() => { bad = true; }).then(done); }
    return [!!div, bad, more];
  };
  // 아직 읽는 중이거나 못 읽었으면 null
  hcdNow = (raw, days, rowsOf, splitsOf) => (div ? hcdMap(raw, days, div, rowsOf, splitsOf) : null);
  // 누른 날짜 칸에 그날 몫의 배당을 적는다. row 는 holdcal.js 의 한 줄 그리기
  hcdDay = (DV, d, row, gain) => { const E = DV && DV.map.get(d) || []; E.forEach(e => row(e.sym + " 배당락 · " + share(e.q), "배당 " + gain(e.usd))); if (E.length) row("배당은 위 손익에 넣지 않은 값입니다.", ""); };
  // U = {gain, pct, tone, mode, won}, cur = 달력에 보이는 달
  hcdPaint = (out, days, DV, cur, U) => {
    if (!on) return; box.textContent = ""; out.appendChild(box); box.dataset.ready = div || bad ? "1" : ""; el(box, "h3", "", "배당락이 있던 날");
    if (!DV) { el(box, "p", bad ? "caw" : "", bad ? "배당 자료를 읽지 못했습니다. 화면을 다시 열면 다시 읽습니다." : "배당 자료를 불러오는 중입니다."); return; }
    const L = days.filter(x => x.pct != null), S = hcdSum(L, DV.map), more1 = () => { if (DV.unk.length) el(box, "p", "caw", "배당 자료가 없어 셈하지 못한 종목: " + DV.unk.join(", ")); if (DV.lost.length) el(box, "p", "caw", "더 옛날 배당은 자료에 없어 빠졌을 수 있습니다: " + DV.lost.map(x => x.sym + "(" + x.d + " 부터 있음)").join(", ")); };
    if (!S.n) { el(box, "p", "", "셈한 기간에 들고 있던 종목의 배당락이 없었습니다."); more1(); return; }
    const all = L.reduce((a, x) => a + x.usd, 0), net = S.usd * (1 - TAX), put = (p, t) => p.appendChild(document.createTextNode(t)), b = (p, v, plain) => el(p, "b", "num " + (plain ? "" : U.tone(v)), U.gain(v));
    const p = el(box, "p"); p.id = "hcdAll"; put(p, "달력의 손익에는 배당이 빠져 있습니다. 셈한 기간(" + L[0].d.slice(2).replace(/-/g, "/") + " ~ " + L[L.length - 1].d.slice(2).replace(/-/g, "/") + ")에 배당락 " + S.n + "번, 배당은 세금 떼기 전 "); b(p, S.usd, true); put(p, ", 미국 세금 " + Math.round(TAX * 100) + "%를 떼면 "); b(p, net, true); put(p, ". 이것까지 더하면 이 기간 손익은 "); b(p, all); put(p, "에서 "); b(p, all + net); put(p, "(으)로 바뀝니다.");
    const mL = L.filter(x => x.d.slice(0, 7) === cur), m = hcdSum(mL, DV.map), q = el(box, "p"); q.id = "hcdMon"; put(q, (+cur.slice(5)) + "월: "); if (m.n) { const u = mL.reduce((a, x) => a + x.usd, 0); put(q, "배당락 " + m.n + "번, 세금 떼기 전 "); b(q, m.usd, true); put(q, ". 세금을 뗀 배당까지 더하면 "); b(q, u); put(q, "에서 "); b(q, u + m.usd * (1 - TAX)); put(q, "."); } else put(q, "배당락 없음.");
    const R = L.filter(x => DV.map.has(x.d)).reverse(), g = el(box, "div", "hdl"); (more ? R : R.slice(0, HCD_SHOW)).forEach(x => {
      const E = DV.map.get(x.d), r = el(g, "button"); r.type = "button"; r.dataset.hcd = x.d; el(r, "span", "num", x.d.slice(2).replace(/-/g, "/")); const a = el(r, "span"); E.forEach(e => { const o = el(a, "span", "", e.sym); o.style.display = "block"; el(o, "small", "", share(e.q) + " × " + per(e.ps)); });
      const c = el(r, "span", "num"), t = E.reduce((s, e) => s + e.usd, 0); el(c, "span", "", "배당 " + U.gain(t)); el(c, "small", U.tone(x.usd), "그날 손익 " + U.gain(x.usd)); r.setAttribute("aria-label", x.d + " 달력에서 보기, 배당 " + U.gain(t));
    });
    if (R.length > HCD_SHOW) { const n = el(box, "button", "wbtn", more ? "최근 것만" : "모두 보기(" + R.length + "일)"); n.type = "button"; n.dataset.hdm = "1"; }
    more1();
    el(box, "p", "caf", "배당락일 앞 종가 때 들고 있던 주식 수에 주당 배당금을 곱한 값입니다. 배당락일에 사면 그 배당은 못 받습니다. 배당락일에는 보통 배당만큼 주가가 낮게 시작해, 그날 손익이 그만큼 나쁘게 보일 수 있습니다. 실제 입금은 지급일이라 몇 주 뒤이고, 증권사가 뗀 금액과 다를 수 있습니다." + (U.won ? " 원화는 배당락일 환율로 바꾼 값입니다." : "") + (U.mode === "now" ? " 지금 주식 수를 그때도 갖고 있었다고 놓은 값이라 실제로 받은 배당이 아닙니다." : "") + " 날짜를 누르면 위 달력에서 그날을 봅니다. 배당 자료: 회사가 발표한 배당(Alpha Vantage · Twelve Data, " + String(div.updated_at_kst || "").slice(0, 10) + " 받음).");
  };
  box.addEventListener("click", e => { const b = e.target.closest("[data-hdm]"); if (!b) return; more = !more; redo(); const f = box.querySelector("[data-hdm]"); if (f) f.focus({ preventScroll: true }); });
})();
