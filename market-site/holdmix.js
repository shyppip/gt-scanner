// holdmix.js — 관심종목 탭 "내 보유, 속을 열어 보면" 카드 (2026-12-22 15:32 개발 작업).
// 보유한 ETF 속에 이미 따로 갖고 있는 종목이 또 들어 있는지(겹침), 레버리지 ETF 까지 셈하면 하루 움직임으로 얼마어치인지, 반도체 쪽에 얼마가 몰려 있는지 셈한다.
// 자료: data/etf/<티커>.json(상위 보유 10개·레버리지 배수, company.js 의 loadEtfAll 이 읽은 것) + 시장 탐색 종목 목록의 산업 분류(X.data) + 보유 값(holdsum.js 의 hsmGet).
// 한계를 그대로 밝힌다: 지수 ETF 는 비중 큰 10개만 알고, RAM 은 스왑으로 운용해 종목별로 풀 수 없다. 모르는 몫을 추정해 채우지 않는다.
// 2026-12-24 21:00 회차: "회사마다, 하루 움직임으로 본 크기"(hmxDeep). SOXL 도 스왑이지만 같은 지수를 직접 담는 SOXX 의 비중을 빌려(hearn.js 의 HERN_SAME) 회사별로 푼다. 보유 금액(전체의 몇 %)이 아니라 하루 움직임으로 본 크기라 위의 겹침 표와 섞지 않는다.
// 곱하기·더하기일 뿐 — 비중을 권하거나 사고팔라는 말, 예측은 만들지 않는다(고정 규칙 1-6). 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-29 10:31 회차: "내 ETF 끼리 겹침"(hmxEtfPairs — company.js etfOverlap 를 보유 ETF 끼리만). 11:10 회차: 짝마다 "내 돈으로" 금액 줄(hmxPairUsd).
// holdtax.js 다음, status.js 앞에 불러온다. hmxCalc 는 node 로 테스트할 수 있다(보유 항목 이름 ↔ 티커는 company.js 의 etfHoldSyms).
const HMX_SEMI_IND = ["Semiconductors", "Semiconductor Materials & Equipment"];   // data/themes.json 의 "반도체" 테마와 같은 산업
const HMX_SEMI_ETF = ["SOXL", "RAM", "SMH", "SOXX"];                              // 자료 파일의 "따라가는 대상"이 반도체·메모리인 ETF(통째로 반도체 쪽으로 셈)
// rows = [{sym, value}](달러), etfs = {티커: 자료}, items = 종목 목록, symsOf(보유 항목) → 티커 배열
function hmxCalc(rows, etfs, items, symsOf) {
  const L = rows.filter(x => x.value > 0), value = L.reduce((s, x) => s + x.value, 0); if (!L.length) return null;
  const info = new Map((items || []).map(x => [x.sym, x])), at = new Map(), get = s => { if (!at.has(s)) at.set(s, { sym: s, direct: 0, via: [] }); return at.get(s); };
  const E = L.filter(x => etfs[x.sym]), lev = [], open = [], shut = [], unk = [], semi = [];
  let exp = 0, more = false;
  L.forEach(x => {
    const d = etfs[x.sym], k = d ? (d.leverage > 0 ? d.leverage : 1) : 1; exp += x.value * k; if (k !== 1) lev.push({ sym: x.sym, x: k, value: x.value, exp: x.value * k });
    if (!d) {
      const v = info.get(x.sym); if (!v || v.type === "etf" || !v.industry) unk.push(x.sym);
      if (!v || v.type !== "etf") get(x.sym).direct = x.value;
      if (v && HMX_SEMI_IND.includes(v.industry)) semi.push({ sym: x.sym, usd: x.value, exp: x.value, part: false });
      return;
    }
    const whole = HMX_SEMI_ETF.includes(x.sym); if (whole) semi.push({ sym: x.sym, usd: x.value, exp: x.value * k, part: false });
    let known = 0, chip = 0, n = 0;
    (k === 1 ? d.top || [] : []).forEach(h => { const s = symsOf(h); if (s.length !== 1 || !(h.w > 0)) return;   // 티커 하나로 정해지는 항목만
      const usd = x.value * h.w / 100, v = info.get(s[0]); n++; known += h.w; get(s[0]).via.push({ etf: x.sym, w: h.w, usd }); if (!whole && v && HMX_SEMI_IND.includes(v.industry)) chip += usd; });
    if (chip > 0) semi.push({ sym: x.sym, usd: chip, exp: chip, part: true });
    if (n) { open.push({ sym: x.sym, n, known }); if (!whole) more = true; } else shut.push(x.sym);
  });
  const all = [...at.values()].map(x => ({ ...x, inside: x.via.reduce((s, v) => s + v.usd, 0) })); all.forEach(x => { x.total = x.direct + x.inside; x.pct = x.total / value * 100; });
  all.sort((a, b) => b.total - a.total); semi.sort((a, b) => b.exp - a.exp);
  const sum = (a, f) => a.reduce((s, x) => s + x[f], 0);
  return { value, etf: E.map(x => x.sym), exp, times: exp / value, lev, both: all.filter(x => x.direct > 0 && x.inside > 0), hidden: all.filter(x => !(x.direct > 0) && x.inside > 0),
    semi: { rows: semi, usd: sum(semi, "usd"), exp: sum(semi, "exp"), more }, open, shut, unk };
}
const HMX_DEEP_SHOW = 5;   // 처음에 보일 줄 수
// 회사마다 하루 움직임으로 본 크기(달러) = 직접 보유 + ETF 보유 금액 × 하루 목표 배수 × 비중.
// P = {same: {SOXL: "SOXX"}, twin: {GOOG: "GOOGL"}, names: [[정규식, 티커]]} — hearn.js 의 HERN_SAME · HERN_TWIN · HERN_NAME. 빌려서 푼 레버리지 ETF 가 하나도 없으면 null(위의 겹침 표로 충분)
function hmxDeep(rows, etfs, symsOf, P) {
  const L = rows.filter(x => x.value > 0), value = L.reduce((s, x) => s + x.value, 0), at = new Map(), open = [], shut = [], own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
  const get = s => { if (!at.has(s)) at.set(s, { sym: s, direct: 0, via: [] }); return at.get(s); }, twin = s => own(P.twin, s) || s; let borrowed = false;
  L.forEach(x => {
    const d = own(etfs, x.sym); if (!d) { if (!(P.skip || []).includes(x.sym)) get(twin(x.sym)).direct += x.value; return; }   // skip: 구성 자료가 없는 ETF — 회사가 아니므로 넣지 않는다
    const k = d.leverage > 0 ? d.leverage : 1, src = own(P.same, x.sym) || x.sym, D = own(etfs, src) || own(P.extra, src); let n = 0, known = 0; const lost = [];
    (D && (D.leverage || 1) === 1 ? D.top || [] : []).forEach(h => {
      if (!(h.w > 0)) return; const nm = (P.names || []).find(z => z[0].test(h.name || "")), s = nm ? [nm[1]] : [...new Set(symsOf(h).map(twin))]; if (s.length !== 1) { lost.push(h.name); return; }
      const g = get(s[0]), usd = x.value * k * h.w / 100, v = g.via.find(z => z.etf === x.sym); n++; known += h.w; if (v) { v.w += h.w; v.usd += usd; } else g.via.push({ etf: x.sym, k, w: h.w, usd });
    });
    if (n) { open.push({ sym: x.sym, src, k, n, known, lost }); if (src !== x.sym) borrowed = true; } else shut.push({ sym: x.sym, src, bad: src !== x.sym && !D });
  });
  if (!borrowed) return { value, rows: [], open, shut, borrowed };
  const all = [...at.values()].map(g => { const exp = g.direct + g.via.reduce((s, v) => s + v.usd, 0); return { ...g, exp, pct: exp / value * 100 }; }).sort((a, b) => b.exp - a.exp || (a.sym < b.sym ? -1 : 1));
  return { value, rows: all, open, shut, borrowed };
}
// 2026-12-29 10:31 개발 작업: 보유한 ETF 끼리 겹침(company.js etfOverlap 를 보유 ETF 끼리만 씀). ovl = etfOverlap(sym, etfs, map).
// → {rows: [{a, b, sum, common: [{sym, a, b}], ofA, ofB}], noStock: [주식을 직접 담지 않는 보유 ETF]} | null(주식을 직접 담는 보유 ETF 가 2개 미만)
// sum = 공통 종목마다 두 ETF 비중 중 작은 값의 합 — 비중 큰 10개만 알아 실제는 이보다 클 수 있다(하한).
// 2026-12-29 11:31 개발 작업: lend = {SOXL: {src: "SOXX", d: SOXX 자료}} (선택) — 주식을 직접 담지 않는(스왑) 보유 ETF 는 같은 지수를 주식으로 담는 ETF 의 비중을 빌려 겹침을 센다.
// 빌린 짝은 lentA · lentB 에 빌려 온 ETF 티커, 결과 lent = {SOXL: "SOXX"}. 레버리지 배수는 곱하지 않는다(보유 비중 겹침이지 하루 움직임 크기가 아님).
function hmxEtfPairs(etfs, map, ovl, lend) {
  if (!etfs || typeof ovl !== "function") return null;
  const E = Object.assign({}, etfs), lent = {};
  if (lend && typeof lend === "object") Object.keys(lend).forEach(a => { const L = lend[a];
    if (!etfs[a] || typeof etfs[a] !== "object" || !L || !L.src || !L.d || typeof L.d !== "object" || !Array.isArray(L.d.top) || ovl(a, etfs, map)) return;
    E[a] = L.d; lent[a] = L.src; });
  const syms = Object.keys(E).filter(s => E[s] && typeof E[s] === "object").sort(), rows = [], seen = new Set(), noStock = new Set(); let withStock = 0;
  syms.forEach(a => {
    const R = ovl(a, E, map); if (!R) { noStock.add(a); return; } withStock++;
    R.rows.forEach(r => { const k = [a, r.etf].sort().join("|"); if (seen.has(k) || !syms.includes(r.etf)) return; seen.add(k);
      rows.push({ a, b: r.etf, sum: r.sum, common: r.common, ofA: R.base.of, ofB: r.of, lentA: lent[a] || null, lentB: lent[r.etf] || null }); });
  });
  if (withStock < 2) return null;
  rows.sort((x, y) => y.sum - x.sum || (x.a + x.b < y.a + y.b ? -1 : 1));
  return { rows, noStock: [...noStock], lent };
}
// 2026-12-29 10:50 개발 작업: 접힌 요약 줄에 붙일 "가장 많이 겹치는 내 ETF 짝". PR = hmxEtfPairs 결과.
// → {a, b, sum, n(공통 종목 수), more(겹침이 있는 다른 짝 수)} | null(PR 없음 · 겹치는 짝 0개)
function hmxPairTop(PR) {
  if (!PR || !Array.isArray(PR.rows)) return null;
  const hit = PR.rows.filter(x => x && Array.isArray(x.common) && x.common.length && isFinite(x.sum) && x.sum > 0); if (!hit.length) return null;
  const t = hit.reduce((m, x) => x.sum > m.sum ? x : m, hit[0]);
  return { a: t.a, b: t.b, sum: t.sum, n: t.common.length, more: hit.length - 1, la: t.lentA || null, lb: t.lentB || null };
}
// 2026-12-29 11:10 개발 작업: 겹침을 금액으로. 짝마다 공통 회사에 두 ETF 를 거쳐 들어간 돈 = Σ (A 보유 금액 × A 비중 + B 보유 금액 × B 비중).
// PR = hmxEtfPairs 결과, val = {티커: 보유 금액(달러)}, total = 보유 전체 금액. → Map("a|b" → {usd, ua, ub, pct}) — 금액을 모르는 짝 · 공통 0개는 넣지 않는다. 비중 큰 10개만 알아 하한.
function hmxPairUsd(PR, val, total) {
  const M = new Map(); if (!PR || !Array.isArray(PR.rows) || !val) return M;
  PR.rows.forEach(x => { const va = val[x.a], vb = val[x.b]; if (!x || !Array.isArray(x.common) || !x.common.length || !(va > 0) || !(vb > 0)) return;
    let ua = 0, ub = 0; x.common.forEach(c => { if (c.a > 0) ua += va * c.a / 100; if (c.b > 0) ub += vb * c.b / 100; });
    const usd = ua + ub; if (usd > 0) M.set(x.a + "|" + x.b, { usd, ua, ub, pct: total > 0 ? usd / total * 100 : null }); });
  return M;
}
if (typeof module !== "undefined") module.exports = { HMX_SEMI_IND, HMX_SEMI_ETF, hmxCalc, hmxDeep, hmxEtfPairs, hmxPairTop, hmxPairUsd };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof window.hsmGet !== "function" || typeof loadEtfAll !== "function") return;
  const KEY = "watch-mix-open", B = "#hmx"; let open = window.innerWidth >= 820, painted = "", asked = false, more = false;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const st = document.createElement("style");
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]{display:none!important}"
    + B + " .hmh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hmh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .hmout{display:flex;flex-direction:column;gap:8px}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " .hmw{color:var(--ma5)}" + B + " .hmf{font-size:11.5px;color:var(--muted)}" + B + " h3{margin:6px 0 0;font-size:13.5px;font-weight:600}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line);font-size:13.5px}" + B + " li b{font-weight:600}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .hmr{text-align:right}" + B + " li small.hmv{grid-column:1/-1}" + B + " .hmm{align-self:flex-start;min-height:40px;padding:0 14px;font-size:13px;border:1px solid var(--line);border-radius:999px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v < 1000 ? 2 : 0, maximumFractionDigits: v < 1000 ? 2 : 0 }), pct = v => v.toFixed(1) + "%", times = v => v.toFixed(2) + "배";
  const box = document.createElement("section"); box.id = "hmx"; box.setAttribute("aria-label", "내 보유 ETF 와 종목의 겹침"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hmh", "내 보유, 속을 열어 보면"), arrow = el(head, "i"), out = el(box, "div", "hmout"); head.type = "button";
  const isEtf = s => ETF_STATE.idxState === "ok" && ETF_STATE.idx.list.includes(s);
  function paint() {
    const H = window.hsmGet(), hide = () => { box.hidden = true; painted = ""; }; if (!H || !H.rows.length) return hide();
    if (!asked) { asked = true; loadEtfAll().then(safe, safe); }
    const uni = typeof X !== "undefined" && X.data ? X.data.items : null, uniBad = typeof X !== "undefined" && !!X.failed, S = ETF_STATE.idxState, held = H.rows.filter(x => isEtf(x.sym)).map(x => x.sym);
    const same = typeof HERN_SAME !== "undefined" ? HERN_SAME : {}, lend = held.map(s => same[s]).filter(s => s && isEtf(s));   // lend: 속을 빌려 볼 ETF(보유하지 않아도 읽는다)
    const other = uni ? H.rows.filter(x => !isEtf(x.sym) && uni.some(u => u.sym === x.sym && u.type === "etf")).map(x => x.sym) : [];
    if (S === "ok" && !held.length && !other.length) return hide();   // ETF 를 안 갖고 있으면 열어 볼 속이 없다
    const wait = S === "idle" || S === "loading" || held.concat(lend).some(s => !ETF_STATE.d[s] || ETF_STATE.d[s] === "loading") || (!uni && !uniBad), bad = held.filter(s => ETF_STATE.d[s] === "failed");
    box.hidden = false;
    const key = JSON.stringify([open, more, S, wait, uniBad, bad, other, H.miss, H.rows.map(x => [x.sym, Math.round(x.value * 100)])]); if (key === painted) return; painted = key;
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; out.textContent = "";
    if (S === "failed") { el(out, "p", "hmw", "ETF 구성 자료(data/etf)를 읽지 못했습니다. 화면을 다시 열어 주세요."); return; }
    if (wait) { el(out, "p", "", "ETF 구성 자료를 불러오는 중…"); return; }
    if (!uni) { el(out, "p", "hmw", "종목 목록(data/universe.json)을 읽지 못해 ETF 속 종목을 맞출 수 없습니다. 화면을 다시 열어 주세요."); return; }
    const etfs = {}; held.forEach(s => { if (!bad.includes(s)) etfs[s] = ETF_STATE.d[s]; });
    const map = etfSymMap(uni), R = hmxCalc(H.rows, etfs, uni, h => etfHoldSyms(h, map)); if (!R) return hide();
    const extra = {}; lend.forEach(s => { if (ETF_STATE.d[s] && typeof ETF_STATE.d[s] === "object") extra[s] = ETF_STATE.d[s]; });
    const Z = hmxDeep(H.rows, etfs, h => etfHoldSyms(h, map), { same, extra, twin: typeof HERN_TWIN !== "undefined" ? HERN_TWIN : {}, names: typeof HERN_NAME !== "undefined" ? HERN_NAME : [], skip: other.concat(bad, H.rows.map(x => x.sym).filter(s => !isEtf(s) && books[s] && books[s].type === "etf")) }), top = Z.rows[0];
    const bold = (p, t) => el(p, "b", "num", t), say = (p, t) => p.appendChild(document.createTextNode(t)), share = v => pct(v / R.value * 100), least = R.semi.more || R.unk.length ? "적어도 " : "", p = el(out, "p");
    if (R.semi.usd > 0) { say(p, "반도체 쪽이 " + least); bold(p, share(R.semi.usd)); if (R.lev.length) { say(p, ", 레버리지까지 셈한 하루 움직임으로는 전체가 "); bold(p, times(R.times)); say(p, " 크기입니다."); } else say(p, "입니다."); }
    else if (R.lev.length) { say(p, "레버리지까지 셈하면 하루 움직임으로 전체가 "); bold(p, times(R.times)); say(p, " 크기입니다."); }
    else if (R.both.length) { say(p, "따로 가진 종목 "); bold(p, R.both.length + "개"); say(p, "가 보유한 ETF 속에도 들어 있습니다."); }
    else say(p, "따로 가진 종목과 보유한 ETF 의 비중 큰 항목이 겹치지 않습니다.");
    if (top) { say(p, " 한 회사로는 " + top.sym + " 이(가) 가장 커서 하루 움직임으로 " + (top.via.length || Z.open.length ? "적어도 " : "") + "보유 전체의 "); bold(p, pct(top.pct)); say(p, " 크기입니다."); }
    const lendE = {}; Object.keys(etfs).forEach(s => { if (same[s] && extra[same[s]]) lendE[s] = { src: same[s], d: extra[same[s]] }; });
    const PR = typeof etfOverlap === "function" ? hmxEtfPairs(etfs, map, etfOverlap, lendE) : null, PT = hmxPairTop(PR), lentNote = (a, src) => a + " 은(는) " + src + " 비중을 빌림";
    if (PT) { say(p, " 내 ETF 끼리는 " + PT.a + " ↔ " + PT.b + " 이(가) 가장 많이 겹쳐 같은 회사 비중이 "); bold(p, "≥ " + pct(PT.sum)); say(p, "(공통 " + PT.n + "개" + (PT.more ? ", 겹치는 짝 " + PT.more + "개 더" : "") + [[PT.a, PT.la], [PT.b, PT.lb]].filter(z => z[1]).map(z => ", " + lentNote(z[0], z[1])).join("") + ")입니다."); }
    if (!open) return;
    const row = (u, name, right, small, sr) => { const li = el(u, "li"); el(li, "b", "", name); el(li, "span", "num hmr", right); el(li, "small", "", small); el(li, "small", "num hmr", sr); return li; };
    if (R.open.length) {
      el(out, "h3", "", "ETF 속에 또 들어 있는 내 종목");
      if (R.both.length) { const u = el(out, "ul"); R.both.forEach(x => row(u, x.sym, usd(x.total), "직접 " + usd(x.direct) + " + " + x.via.map(v => v.etf + " 속 " + usd(v.usd)).join(" + "), "전체의 " + pct(x.pct))); }
      else el(out, "p", "", "비중 큰 항목 안에는 따로 가진 종목이 없습니다.");
      if (R.hidden.length) el(out, "p", "", "따로 사지 않았지만 ETF 로 갖게 된 큰 종목: " + R.hidden.slice(0, 5).map(x => x.sym + " " + usd(x.inside)).join(" · ") + (R.hidden.length > 5 ? " 외 " + (R.hidden.length - 5) + "개" : ""));
    }
    if (PR && PR.rows.length) {
      el(out, "h3", "", "내 ETF 끼리 겹침"); const u = el(out, "ul"); u.setAttribute("aria-label", "보유한 ETF 두 개씩, 같은 회사를 함께 담은 비중(하한), 큰 순");
      const val = {}; H.rows.forEach(r => { if (r.value > 0) val[r.sym] = (val[r.sym] || 0) + r.value; }); const PU = hmxPairUsd(PR, val, R.value);
      PR.rows.forEach(x => { const li = row(u, x.a + " ↔ " + x.b, x.common.length ? "≥ " + pct(x.sum) : "겹침 없음", x.common.length ? "공통 " + x.common.length + "개: " + x.common.slice(0, 3).map(c => c.sym + " " + c.a.toFixed(1) + "%·" + c.b.toFixed(1) + "%").join(" · ") + (x.common.length > 3 ? " 외 " + (x.common.length - 3) + "개" : "") : "비중 큰 항목 중 같은 회사 없음", x.common.length ? "겹치는 비중" : ""), m = PU.get(x.a + "|" + x.b), ln = [[x.a, x.lentA], [x.b, x.lentB]].filter(z => z[1]);
        if (ln.length) el(li, "small", "hmv", "빌린 값: " + ln.map(z => lentNote(z[0], z[1])).join(" · ") + "(스왑이라 속이 안 보임)");
        if (m) el(li, "small", "hmv", "내 돈으로: 공통 회사에 두 ETF 를 거쳐 든 돈 ≥ " + usd(m.usd) + "(" + x.a + " 속 " + usd(m.ua) + " + " + x.b + " 속 " + usd(m.ub) + (m.pct != null ? ", 보유 전체의 " + pct(m.pct) : "") + ")"); });
      el(out, "p", "", "겹치는 비중 = 같은 회사마다 두 ETF 비중 중 작은 값의 합입니다. \"내 돈으로\" = 공통 회사마다 (ETF 보유 금액 × 그 ETF 속 비중)을 두 ETF 모두 더한 값입니다. 두 ETF 모두 비중 큰 항목(각 " + [...new Set(PR.rows.flatMap(x => [x.ofA, x.ofB]))].join("·") + "개)만 알아 실제 겹침은 이보다 클 수 있습니다." + (PR.noStock.length ? " " + PR.noStock.join("·") + "은(는) 스왑·현금으로 운용해 여기서 셈하지 않았습니다." : "") + (Object.keys(PR.lent || {}).length ? " " + Object.keys(PR.lent).map(a => a + "은(는) 스왑이라 속이 안 보여 같은 지수를 주식으로 담는 " + PR.lent[a] + "의 비중 큰 항목을 빌려 셈했습니다").join(". ") + ". 실제 스왑 구성과 다를 수 있고, 레버리지 배수는 곱하지 않았습니다(보유 금액 기준 비중 겹침)." : ""));
    }
    if (R.lev.length) {
      el(out, "h3", "", "레버리지까지 셈한 크기"); const u = el(out, "ul");
      R.lev.forEach(x => row(u, x.sym, usd(x.exp), usd(x.value) + " × 하루 " + x.x + "배", "보유 전체 대비 " + share(x.exp)));
      const q = el(out, "p"); say(q, "보유 전체는 " + usd(R.value) + ", 하루 움직임으로는 약 "); bold(q, usd(R.exp)); say(q, "어치(" + times(R.times) + ")입니다. 하루 목표 배수를 곱한 어림이며, 이틀 이상이면 배수대로 움직이지 않습니다.");
    }
    if (Z.rows.length) {
      el(out, "h3", "", "회사마다, 하루 움직임으로 본 크기");
      const u = el(out, "ul"); u.setAttribute("aria-label", "회사마다 직접 가진 몫과 ETF 를 거친 몫을 더한 크기, 큰 순");
      (more ? Z.rows : Z.rows.slice(0, HMX_DEEP_SHOW)).forEach(x => { const li = el(u, "li"); el(li, "b", "", x.sym); el(li, "span", "num hmr", usd(x.exp)); el(li, "small", "", "1% 움직이면 " + usd(x.exp / 100)); el(li, "small", "num hmr", "보유 전체의 " + pct(x.pct) + " 크기");
        el(li, "small", "hmv", (x.direct > 0 ? ["직접 " + usd(x.direct)] : []).concat(x.via.map(v => v.etf + " 속 " + usd(v.usd) + "(비중 " + v.w.toFixed(1) + "%" + (v.k !== 1 ? " × " + v.k + "배" : "") + ")")).join(" + ")); });
      if (Z.rows.length > HMX_DEEP_SHOW) { const m = el(out, "button", "hmm", more ? "큰 " + HMX_DEEP_SHOW + "개만 보기" : "나머지 " + (Z.rows.length - HMX_DEEP_SHOW) + "개 더 보기"); m.type = "button"; m.dataset.hmxmore = "1"; m.setAttribute("aria-expanded", String(more)); }
      el(out, "p", "", Z.open.filter(o => o.src !== o.sym).map(o => o.sym + "은(는) 스왑이라 속이 안 보여, 같은 지수를 주식으로 담는 " + o.src + "의 비중 큰 " + o.n + "개(자산의 " + pct(o.known) + ")를 빌려 " + o.k + "배로 셈했습니다" + (o.lost.length ? "(티커를 못 맞춰 뺀 항목: " + o.lost.join(" · ") + ")" : "")).join(". ") + ". 실제 스왑 구성과 조금 다를 수 있고, 나머지 회사 몫은 빠져 있어 실제는 이보다 클 수 있습니다. \"1% 움직이면\"은 그 회사만 움직일 때의 하루 크기입니다.");
    }
    if (R.semi.rows.length) {
      el(out, "h3", "", "반도체 쪽에 몰린 몫"); const u = el(out, "ul");
      R.semi.rows.forEach(x => row(u, x.sym, usd(x.usd), x.part ? "비중 큰 항목 중 반도체 종목만" : HMX_SEMI_ETF.includes(x.sym) ? String(etfs[x.sym].target || "반도체 ETF") : "직접 보유", x.exp !== x.usd ? "하루 움직임 " + usd(x.exp) : "전체의 " + share(x.usd)));
      const q = el(out, "p"); say(q, "모두 " + least); bold(q, usd(R.semi.usd) + " (" + share(R.semi.usd) + ")"); if (R.semi.exp !== R.semi.usd) { say(q, ", 레버리지까지 셈하면 하루 움직임으로 " + least); bold(q, usd(R.semi.exp)); say(q, "어치"); } say(q, "입니다.");
    }
    if (R.open.length) el(out, "p", "", R.open.map(x => x.sym + "은(는) 비중 큰 " + x.n + "개(자산의 " + pct(x.known) + ")만 압니다").join(", ") + ". 나머지 속에도 내 종목이 더 있을 수 있어 실제 겹침은 이보다 클 수 있습니다.");
    const lent = Z.open.map(o => o.sym), dark = R.shut.filter(s => !lent.includes(s)), torn = Z.shut.filter(o => o.bad).map(o => o.src);
    if (torn.length) el(out, "p", "hmw", "비중을 빌려 올 자료(" + torn.join(", ") + ")를 읽지 못했습니다. 화면을 다시 열어 주세요.");
    if (dark.length) el(out, "p", "", dark.join("·") + "은(는) 스왑(파생 계약)과 현금으로 운용해 어떤 종목이 얼마씩인지 풀지 못합니다.");
    const no = other.concat(bad); if (no.length) el(out, "p", "hmw", "구성 자료가 없어 속을 열지 못한 ETF: " + no.join(", ") + " (레버리지 1배로 셈함)");
    const unk = R.unk.filter(s => !no.includes(s)); if (unk.length) el(out, "p", "hmw", "산업 분류 자료가 없어 반도체인지 따지지 못한 종목: " + unk.join(", "));
    if (H.miss.length) el(out, "p", "hmw", "가격을 몰라 뺀 종목: " + H.miss.join(", "));
    const got = held.map(s => etfs[s] && etfs[s].collected_at_kst).filter(Boolean).sort();
    el(out, "p", "hmf", "가격은 위 \"내 보유 한눈에\"와 같습니다. " + (got.length ? "ETF 구성: " + (etfs[held.find(s => etfs[s])].source || "출처 미표시") + ", " + got[0] + " 한국시간에 받음(구성 기준일은 출처에 없음). " : "") + (Z.rows.length ? Z.open.filter(o => o.src !== o.sym).map(o => o.src + " 비중은 " + (extra[o.src].collected_at_kst || "시각 미표시") + " 한국시간에 받음. ").join("") : "") + "산업 분류: 시장 탐색 종목 목록(GICS, " + (X.data.sector_as_of || "기준일 미표시") + "). 지금 모습을 셈한 것일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  function safe() { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } }
  out.addEventListener("click", e => { if (!e.target.closest || !e.target.closest("[data-hmxmore]")) return; more = !more; safe(); const b = out.querySelector("[data-hmxmore]"); if (b) b.focus({ preventScroll: true }); });
  head.addEventListener("click", () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } safe(); });
  document.addEventListener("input", e => { if (e.target.dataset && e.target.dataset.hss) safe(); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
