// pricecheck.js — 관심종목 탭 "산 기록" · "판 기록"에 적은 가격이 그날 실제로 거래된 가격과 맞는지 보기 (2026-12-24 개발 작업).
// ① 적는 칸 아래에 그 종목의 그날 저가~고가를 바로 보인다. ② 이미 적은 것 가운데 저가~고가를 5%(PCK_OUT, buyimport.js BIM_OUT · buybench.js BVS_OUT 과 같은 폭) 넘게 벗어났거나 장이 쉰 날인 것을 모아 보인다.
// 자료는 화면이 이미 읽어 둔 저장 일봉(정규장, 분할 조정)뿐이다. 커넥터 · db 를 부르지 않는다. 기록은 스스로 고치지 않는다 — "고치기"는 각 카드의 원래 단추(data-byed · data-sged)를 그대로 쓴다.
// 가격 범위는 적은 날의 단위로 되돌려(분할 조정 값 × 그 뒤 분할 비율) 견준다. 짐작(하루 밀린 날짜 · 소수점 · 원화 · 분할 뒤 가격)은 "확인해 보세요"로만 적는다.
// "이대로 맞음"은 이 기기 localStorage "price-check-ok" 에 {id|날짜|가격: 1}로 남는다. 날짜나 가격을 고치면 다시 살핀다. 2026-12-24 15:5x 부터 "적어 둔 값 백업"에 들어간다(mybackup.js chk · bakSigs — 글자 모양이나 pckScan 에 주는 날짜 · 가격을 바꾸면 그쪽도 함께).
// buylog.js · selllog.js 앞에 불러온다. pckLook 은 node 로 테스트할 수 있다.
const PCK_KEY = "price-check-ok", PCK_OUT = 0.05, PCK_SHOW = 4, PCK_BACK = 3, PCK_MAX = 600;   // BACK = 앞뒤로 살필 거래일 수, MAX = 기억할 "이대로 맞음" 수
// bars = 저장 일봉 [{d, h, l}](옛날이 앞), splits = [{date, ratio}], d 날짜, p 적은 가격(없으면 null), loose = 결제일로 적었을 수 있음(판 기록), fx = 그날 환율 또는 null
// → null 볼 자료 없음 | { st, d, lo, hi (적은 날 단위), off 벗어난 % (위 +, 아래 −), last 마지막 저장일, hint }
// st: "day" 가격을 안 적음 | "in" 범위 안 | "near" 5% 안에서 벗어남 | "out" 넘게 벗어남 | "shut" 일봉이 없는 날 | "late" 저장 일봉보다 뒤 | "back" 결제일이면 앞 거래일(hint.d)과 맞음
// hint: { k: "split" | "dot"(v 맞을 가격) | "won"(v 달러) | "day"(d 그 가격이 있던 가까운 거래일) } 또는 null
function pckLook(bars, splits, d, p, loose, fx) {
  if (!bars || !bars.length || !d || d < bars[0].d) return null; const last = bars[bars.length - 1].d; if (d > last) return { st: "late", d, last, hint: null };
  const K = x => (Array.isArray(splits) ? splits : []).reduce((m, z) => (z && z.date > x && z.ratio > 0 ? m * z.ratio : m), 1);
  const R = b => { const k = K(b.d); return { lo: b.l * k, hi: b.h * k }; }, E = 0.006, inn = (v, r, t) => r.lo > 0 && v >= r.lo * (1 - t) - E && v <= r.hi * (1 + t) + E;   // E = 센트 반올림
  let i = bars.findIndex(b => b.d >= d); const shut = bars[i].d !== d, r = shut ? null : R(bars[i]); if (r && !(r.lo > 0 && r.hi >= r.lo)) return null;
  const o = Object.assign({ st: "day", d, last, off: 0, hint: null }, r || {}); if (!(p > 0)) { if (shut) o.st = "shut"; return o; }
  if (r) { if (inn(p, r, 0)) { o.st = "in"; return o; } o.off = (p > r.hi ? p / r.hi - 1 : p / r.lo - 1) * 100; if (inn(p, r, PCK_OUT)) { o.st = "near"; return o; } }
  if (loose) for (let j = i - 1; j >= 0 && j >= i - PCK_BACK; j--) if (inn(p, R(bars[j]), PCK_OUT)) { o.st = "back"; o.hint = { k: "day", d: bars[j].d }; return o; }
  o.st = shut ? "shut" : "out";
  if (r) {
    if (K(d) !== 1 && inn(p, { lo: bars[i].l, hi: bars[i].h }, 0)) { o.hint = { k: "split" }; return o; }
    const m = [0.1, 10, 0.01, 100].find(z => inn(p * z, r, 0)); if (m) { o.hint = { k: "dot", v: +(p * m).toFixed(4) }; return o; }
    if (fx > 0 && inn(p / fx, r, 0.01)) { o.hint = { k: "won", v: p / fx }; return o; }
  }
  for (let n = 1; n <= PCK_BACK && !o.hint; n++) for (const j of shut ? [i - n, i + n - 1] : [i - n, i + n]) if (!o.hint && bars[j] && inn(p, R(bars[j]), 0)) o.hint = { k: "day", d: bars[j].d };
  return o;
}
const pckBad = o => !!o && (o.st === "out" || o.st === "shut");
if (typeof module !== "undefined") module.exports = { pckLook, pckBad };

function pckBars(s) { const b = typeof books !== "undefined" ? books[s] : null; return b && b.rows ? b.rows.filter(r => r && !r.live && r.h > 0 && r.l > 0) : []; }
function pckOk() { try { const o = JSON.parse(localStorage.getItem(PCK_KEY)); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
function pckSig(x) { return x.id + "|" + x.d + "|" + x.p; }
// L = [{id, sym, d, p, loose, fx}] → { bad: [{x, o}] 최근 것이 위, quiet: 이대로 맞다고 한 [{x, o}] }. buylog.js · selllog.js 가 그릴 때마다 부른다
function pckScan(L, splitsOf) {
  const ok = pckOk(), memo = {}, bad = [], quiet = [];
  L.forEach(x => { const o = pckLook(memo[x.sym] || (memo[x.sym] = pckBars(x.sym)), splitsOf(x.sym), x.d, x.p, x.loose, x.fx); if (pckBad(o)) (ok[pckSig(x)] === 1 ? quiet : bad).push({ x, o }); });
  const by = (a, b) => (a.x.d < b.x.d ? 1 : a.x.d > b.x.d ? -1 : 0); return { bad: bad.sort(by), quiet: quiet.sort(by) };
}
const pckUsd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pckMd = d => +d.slice(5, 7) + "/" + +d.slice(8, 10), pckOff = o => Math.abs(o.off).toFixed(1) + "% " + (o.off > 0 ? "높습니다" : "낮습니다");
function pckHint(o) {
  const h = o.hint; if (!h) return ""; if (h.k === "split") return "주식 분할 뒤 기준의 가격이면 범위 안입니다. 적은 날의 분할 전 가격과 주 수가 맞는지 확인해 보세요.";
  if (h.k === "dot") return "소수점 자리가 밀렸는지 확인해 보세요. " + pckUsd(h.v) + "이면 범위 안입니다."; if (h.k === "won") return "원화로 적었는지 확인해 보세요. 그날 환율로 나누면 " + pckUsd(h.v) + "입니다.";
  return pckMd(h.d) + "에는 이 가격에 거래됐습니다. 날짜를 확인해 보세요(한국 날짜는 미국보다 하루 늦을 수 있음).";
}
function pckStyle() {
  if (document.getElementById("pckStyle")) return; const s = document.createElement("style"); s.id = "pckStyle";
  s.textContent = "form .pckf{grid-column:1/-1;margin:0;font-size:12.5px;color:var(--soft)}form .pckf.pckw,.pckb .pckt{color:var(--ma5)!important}.pckb{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:10px;padding:10px 12px}.pckb h3{margin:0!important}.pckb ul{border-top:0!important}.pckb li:last-child{border-bottom:0!important;padding-bottom:0!important}.pckb li small{grid-column:1/-1}.pckb li .pckg{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}";
  document.head.appendChild(s);
}
// 적는 칸 안내. after = 이 요소 바로 뒤에 놓는다, q = {sym, d, p, loose, fx, word "산" | "판"}
function pckForm(after, q, splitsOf) {
  pckStyle(); let n = after.nextElementSibling; if (!n || !n.classList.contains("pckf")) { n = document.createElement("p"); n.className = "pckf"; n.hidden = true; n.setAttribute("aria-live", "polite"); after.after(n); }
  const o = /^[A-Z][A-Z0-9.\-]{0,9}$/.test(q.sym) && q.d ? pckLook(pckBars(q.sym), splitsOf(q.sym), q.d, q.p, q.loose, q.fx) : null; let t = "", bad = false;
  if (o && o.st === "late") t = q.p > 0 ? "저장된 일봉이 " + pckMd(o.last) + "까지라 이 날의 가격은 견줘 보지 못합니다." : "";
  else if (o) {
    const at = pckMd(o.d) + " " + q.sym, R = o.lo > 0 ? at + " 정규장 가격: " + pckUsd(o.lo) + " ~ " + pckUsd(o.hi) + "." : "";
    if (o.st === "day") t = R; else if (o.st === "in") t = R + " 적은 가격이 이 안에 있습니다.";
    else if (o.st === "near") t = R + " 적은 가격은 이보다 " + pckOff(o) + ". 정규장 밖에서 거래했다면 그럴 수 있습니다.";
    else if (o.st === "back") t = (R || at + "은 저장된 일봉이 없는 날입니다.") + " 적은 가격은 " + pckMd(o.hint.d) + "의 가격과 맞습니다. 결제일로 적은 것이면 그대로 두세요.";
    else { bad = true; t = (o.st === "shut" ? at + "은 저장된 일봉이 없는 날입니다. 미국 장이 쉰 날이거나 한국 날짜일 수 있습니다." : R + " 적은 가격은 이보다 " + pckOff(o) + ".") + (pckHint(o) ? " " + pckHint(o) : ""); }
  }
  if (n.textContent !== t) n.textContent = t; n.classList.toggle("pckw", bad); n.hidden = !t;
}
const pckAll = {};
// 묶음 그리기. kind = "buy" | "sell", S = pckScan 결과, again = 다시 그리기. "고치기"는 카드의 원래 단추 이름을 달아 카드가 스스로 연다
function pckPaint(out, kind, S, again) {
  if (!S || (!S.bad.length && !S.quiet.length)) return; pckStyle();
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; }, btn = (to, t) => { const b = el(to, "button", "wbtn", t); b.type = "button"; return b; };
  const buy = kind === "buy", word = buy ? "산" : "판", id = "pck-" + kind, back = q => { again(); const n = document.querySelector("#" + id + " " + q) || document.querySelector("#" + id + " button"); if (n) n.focus({ preventScroll: true }); };
  const keep = f => { const o = pckOk(); f(o); const K = Object.keys(o); K.slice(0, Math.max(0, K.length - PCK_MAX)).forEach(k => delete o[k]); try { localStorage.setItem(PCK_KEY, JSON.stringify(o)); } catch (e) { return false; } return true; };
  const box = el(out, "div", "pckb"); box.id = id;
  if (S.bad.length) {
    el(box, "h3", "", "가격이나 날짜를 확인할 기록 " + S.bad.length + "건"); el(box, "p", "", word + " 가격이 그날 저가~고가를 " + PCK_OUT * 100 + "% 넘게 벗어났거나, 일봉이 없는 날입니다. 틀린 값이면 평균 단가와 손익도 함께 틀립니다.");
    const u = el(box, "ul"); u.setAttribute("aria-label", "확인할 " + word + " 기록");
    (pckAll[kind] ? S.bad : S.bad.slice(0, PCK_SHOW)).forEach(({ x, o }) => {
      const li = el(u, "li"), nm = x.sym + " " + x.d; el(li, "b", "", x.sym + " · " + x.d.slice(2).replace(/-/g, "/")); el(li, "span", "num", pckUsd(x.p));
      el(li, "small", "pckt", o.st === "shut" ? "저장된 일봉이 없는 날입니다(미국 장이 쉰 날이거나 한국 날짜)." : "그날 " + pckUsd(o.lo) + " ~ " + pckUsd(o.hi) + ", 이보다 " + pckOff(o)); const h = pckHint(o); if (h) el(li, "small", "", h);
      const g = el(li, "div", "pckg"), a = btn(g, "고치기"), b = btn(g, "이대로 맞음"); a.dataset[buy ? "byed" : "sged"] = x.id; a.setAttribute("aria-label", nm + " " + word + " 기록 고치기"); b.setAttribute("aria-label", nm + " " + word + " 기록 이대로 맞음");
      b.addEventListener("click", e => { e.stopPropagation(); if (!keep(q => { q[pckSig(x)] = 1; })) { b.textContent = "저장하지 못했습니다"; return; } back("ul button"); });
    });
    if (S.bad.length > PCK_SHOW) { const m = btn(box, pckAll[kind] ? "최근 " + PCK_SHOW + "건만 보기" : S.bad.length + "건 모두 보기"); m.dataset.pckmore = "1"; m.addEventListener("click", e => { e.stopPropagation(); pckAll[kind] = !pckAll[kind]; back("[data-pckmore]"); }); }
    el(box, "p", buy ? "byf" : "sgf", "저장된 정규장 일봉과 견준 것입니다. 정규장 밖에서 거래했거나" + (buy ? ", 여러 번 산 것을 평균 단가 한 줄로 적었다면" : " 여러 번 판 것을 평균으로 적었다면") + " 맞는 기록도 여기에 나올 수 있습니다. 그때는 \"이대로 맞음\"을 눌러 주세요.");
  }
  if (S.quiet.length) { const q = btn(box, "이대로 맞다고 한 " + S.quiet.length + "건 다시 살피기"); q.addEventListener("click", e => { e.stopPropagation(); keep(o => S.quiet.forEach(z => { delete o[pckSig(z.x)]; })); back("ul button"); }); }
}
