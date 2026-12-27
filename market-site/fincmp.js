// fincmp.js — 비교 탭 "실적 · 주가 배수" 표 (2026-12-22 개발 작업, 로드맵 P·S).
// 관심종목 주식마다 회사가 SEC 에 낸 재무 값(data/company/<티커>_fin.json)으로 ① 벌이: 매출 증감·영업이익률·순이익률·순이익 증감 ② 주가와 견주기: PER·PSR·순이익 증감·주가 1년 을 나란히 놓는다.
// 가격은 저장된 마지막 확정 종가. 새 자료·커넥터는 부르지 않는다. 지난 실적을 나눗셈한 것일 뿐 — 싸다·비싸다 판정, 점수, 예상 실적, 매수·매도 판단은 만들지 않는다. 글자는 textContent 로만 넣는다.
// company.js(finTtm·finMargin·finShareRange)·glance.js(glTtmYoy) 의 계산을 그대로 써서 기업 정보 화면·한눈에 보기와 값이 같다. compare.js·company.js·glance.js·earnmove.js 다음에 불러온다.
// 2026-12-23 21:31 회차: 셋째 보기 ③ 분기별 흐름 — 최근 4개 분기마다 매출이 1년 전 같은 분기보다 몇 % 늘었는지(finYoy)와 그 분기 순이익률(finMargin). 4분기 합으로는 안 보이는 "빨라지는지 · 느려지는지"를 본다.
// 2026-12-28 07:33 개발 작업: 표의 종목 이름을 누르면 차트 탭 맨 위가 아니라 그 회사 기업 정보 화면의 "재무" 칸(이 표와 같은 SEC 값)으로 바로 간다 — fncGoFin · fncFinHead, IIFE 안 toFin.
//   openCompany(company.js)가 없으면 예전처럼 openChart. 돌아오기는 기업 정보 "← 비교로" 또는 tabback.js "← 비교 탭".
// fncShares·fncQs·fncFlow·fncRow·fncSort·fncCount 는 node 로 테스트할 수 있다(fns 로 위 함수를 넘긴다).
const FNC_VKEY = "cmp-fin-view", FNC_SHARP = 1.05, FNC_DAY = 86400000;
const FNC_VIEWS = [["벌이", "earn"], ["주가와 견주기", "price"], ["분기별 흐름", "qtr"]];
const FNC_COLS = {
  earn: [["order", "종목", ""], ["revYoy", "매출", "1년 전보다"], ["opm", "영업이익률", "1년 전"], ["nim", "순이익률", "1년 전"], ["niYoy", "순이익", "1년 전보다"]],
  price: [["order", "종목", ""], ["per", "PER", "이익의 몇 배"], ["psr", "PSR", "매출의 몇 배"], ["niYoy", "순이익", "1년 전보다"], ["px1y", "주가", "1년 전보다"]],
  qtr: [["order", "종목", ""], ["g3", "3분기 전", "매출 · 이익률"], ["g2", "2분기 전", "매출 · 이익률"], ["g1", "1분기 전", "매출 · 이익률"], ["g0", "최근 분기", "매출 · 이익률"]]
};
const fncFns = f => f || { finTtm, finMargin, finShareRange, glTtmYoy, finYoy };
// 주식 수 = 순이익 ÷ 희석 EPS. EPS 가 센트로 반올림돼 있으므로 위아래 폭이 5% 안인 가장 최근 분기만 쓴다(없으면 null).
// "연간 − 3개 분기"로 만든 EPS 는 반올림이 쌓여 쓰지 않는다. 그 분기 뒤에 주식 분할이 있었는데 옛 기준이면(eps_old) 쓰지 않는다
function fncShares(quarters, fns) {
  const F = fncFns(fns), L = (quarters || []).slice(-4);
  for (let i = L.length - 1; i >= 0; i--) {
    const r = L[i]; if (r.eps_old || (r.derived || []).some(k => k === "eps" || k === "ni")) continue;
    const I = F.finShareRange(r); if (!I || I === "bad" || !(I.hi / I.lo <= FNC_SHARP)) continue;
    return { n: r.ni / r.eps, end: r.end, how: "eps" };
  }
  return null;
}
// 최근 4개 분기(오래된 분기가 앞) → [{end, start, rev, ni, rev0(1년 전 같은 분기 매출), yoy(% | null), nim(% | null), wk(1년 전 분기보다 몇 주 긴지), derived}]. 분기가 모자라면 있는 것만
function fncQs(quarters, fns) {
  const F = fncFns(fns), q = quarters || [], num = v => (v == null ? null : v), len = r => (r.start ? (Date.parse(r.end) - Date.parse(r.start)) / FNC_DAY : null);
  return q.slice(-4).map((r, k, a) => {
    const i = q.length - a.length + k, t = Date.parse(r.end) - 365 * FNC_DAY, b = q.find(x => Math.abs(Date.parse(x.end) - t) <= 20 * FNC_DAY), la = len(r), lb = b ? len(b) : null;   // finYoy 와 같은 기준(365일 전 ±20일)
    return { end: r.end, rev: num(r.rev), ni: num(r.ni), rev0: b ? num(b.rev) : null, yoy: F.finYoy(q, i, "rev"), nim: F.finMargin(num(r.ni), num(r.rev)), wk: la != null && lb != null ? Math.round((la - lb) / 7) : 0, derived: (r.derived || []).includes("rev") };
  });
}
// 줄들 → 최근 분기 매출 증가율이 바로 앞 분기 증가율보다 커진 · 작아진 종목(0.05%p 안은 어느 쪽도 아님), 3번 내리 커진 · 작아진 종목. n = 두 값이 다 있는 종목 수
function fncFlow(list) {
  const s = a => a.map(x => x.sym), L = list.filter(x => x.g0 != null && x.g1 != null), A = L.filter(x => x.g2 != null && x.g3 != null), up = (a, b) => b - a >= 0.05;
  return { n: L.length, up: s(L.filter(x => up(x.g1, x.g0))), down: s(L.filter(x => up(x.g0, x.g1))),
    up3: s(A.filter(x => up(x.g3, x.g2) && up(x.g2, x.g1) && up(x.g1, x.g0))), down3: s(A.filter(x => up(x.g2, x.g3) && up(x.g1, x.g2) && up(x.g0, x.g1))) };
}
// rows = 저장 일봉(오래된 날이 앞), cap = {usd, date}(시장 탐색 목록의 시가총액, 주식 수를 못 구할 때만), splits = [{date}], earnDays = [{d}]
function fncRow(sym, fin, rows, o, fns) {
  const F = fncFns(fns), O = o || {}, R = (rows || []).filter(r => r && !r.live && r.c > 0), last = R[R.length - 1] || null;
  const out = { sym, ok: false, px: last ? last.c : null, pxDay: last ? last.d : null, px1y: null, revYoy: null, niYoy: null, opm: null, nim: null, per: null, psr: null, qs: [], g0: null, g1: null, g2: null, g3: null };
  if (last) {   // 1년 전 = 365일 전 날짜 또는 그 앞 마지막 거래일(일주일 안)
    const t = Date.parse(last.d) - 365 * FNC_DAY; let a = null; R.forEach(r => { if (Date.parse(r.d) <= t) a = r; });
    if (a && t - Date.parse(a.d) <= 7 * FNC_DAY) { out.px1y = (last.c / a.c - 1) * 100; out.pxFrom = a.d; }
  }
  const q = fin && Array.isArray(fin.quarters) ? fin.quarters : null; if (!q || !q.length) return out;
  out.qs = fncQs(q, F); out.qs.forEach((x, i) => { out["g" + (out.qs.length - 1 - i)] = x.yoy; });
  const old = q.slice(0, -4), T = k => F.finTtm(q, k), B = k => (old.length >= 4 ? F.finTtm(old, k) : null), v = t => (t ? t.val : null);
  const rev = T("rev"), op = T("op"), ni = T("ni"), eps = T("eps"), rev0 = B("rev"), op0 = B("op"), ni0 = B("ni"), lq = q[q.length - 1];
  out.revYoy = F.glTtmYoy(q, "rev", F.finTtm); out.niYoy = F.glTtmYoy(q, "ni", F.finTtm);
  const yr = out.revYoy != null;   // 앞의 4분기가 정확히 1년 앞일 때만 견준다
  Object.assign(out, { ok: !!rev, end: lq.end, filed: fin.latest_filed || "", rev: v(rev), ni: v(ni), eps: v(eps), rev0: yr ? v(rev0) : null, ni0: yr ? v(ni0) : null,
    opm: F.finMargin(v(op), v(rev)), nim: F.finMargin(v(ni), v(rev)), opm0: yr ? F.finMargin(v(op0), v(rev0)) : null, nim0: yr ? F.finMargin(v(ni0), v(rev0)) : null });
  // 순이익 증감률을 낼 수 없을 때의 까닭(1년 전이 적자)
  if (out.niYoy == null && out.ni != null && out.ni0 != null && out.ni0 <= 0) out.niWhy = out.ni > 0 ? "흑자로" : out.ni < out.ni0 ? "적자 늘어남" : "적자 줄어듦";
  const e = (O.earnDays || []).map(x => x.d).filter(d => d > out.filed && (!last || d <= new Date(Date.parse(last.d) + 60 * FNC_DAY).toISOString().slice(0, 10))).sort().pop(); if (e && out.filed) out.newer = e;
  if ((O.splits || []).some(s => s && s.date > lq.end)) { out.split = true; return out; }   // 마지막 공시 분기 뒤에 분할 → 주식 수 기준이 달라 배수를 내지 않는다
  let sh = fncShares(q, F);
  if (!sh && O.cap && O.cap.usd > 0 && O.cap.date) { const c = R.filter(r => r.d <= O.cap.date).pop(); if (c && Date.parse(O.cap.date) - Date.parse(c.d) <= 7 * FNC_DAY && !(O.splits || []).some(s => s.date > O.cap.date)) sh = { n: O.cap.usd / c.c, end: O.cap.date, how: "cap" }; }
  out.shares = sh;
  if (last) {
    if (out.eps != null) { if (out.eps > 0) { out.per = last.c / out.eps; out.perHow = "eps"; } else out.loss = true; }
    else if (out.ni != null && out.ni <= 0) out.loss = true;
    else if (out.ni > 0 && sh) { out.per = last.c * sh.n / out.ni; out.perHow = "ni"; }
    if (sh && out.rev > 0) out.psr = last.c * sh.n / out.rev;
  }
  return out;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 같은 값이면 내 순서, 입력은 바꾸지 않는다
function fncSort(list, key, dir) {
  if (key === "order") return list.slice();
  return list.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
function fncCount(list) {
  const L = list.filter(x => x.ok), s = a => a.map(x => x.sym), g = L.filter(x => x.revYoy != null), b = L.filter(x => x.niYoy != null && x.px1y != null);
  return { n: L.length, revN: g.length, revUp: s(g.filter(x => x.revYoy > 0)), loss: s(L.filter(x => x.ni != null && x.ni <= 0)), bothN: b.length,
    pxMore: s(b.filter(x => x.px1y > x.niYoy)), niMore: s(b.filter(x => x.px1y < x.niYoy)), newer: L.filter(x => x.newer) };
}
// 종목 이름을 눌렀을 때 갈 곳(2026-12-28). sym 을 다듬어 티커 모양이 아니면 null, 기업 정보를 열 수 있으면 "co", 아니면 "chart"
function fncGoFin(sym, canCo) {
  const s = String(sym == null ? "" : sym).trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(s)) return null;
  return { sym: s, how: canCo ? "co" : "chart" };
}
// 기업 정보 화면(root)에서 그 종목의 "재무" 칸 제목(h2.dsh, 글자가 "재무"로 시작)을 찾는다. 아직 불러오는 중이면 null(다 그려질 때까지 기다림)
function fncFinHead(root, coSym, sym) {
  if (!root || coSym !== sym) return null;
  const h = Array.from(root.querySelectorAll("h2.dsh")).find(x => /^재무/.test(String(x.textContent || "").trim()));
  if (!h) return null;
  const nx = h.nextElementSibling;
  return nx && /불러오는 중/.test(String(nx.textContent || "")) ? null : h;
}
if (typeof module !== "undefined") module.exports = { fncShares, fncQs, fncFlow, fncRow, fncSort, fncCount, FNC_COLS, fncGoFin, fncFinHead };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, view: "earn" }, D = { state: "idle", fin: {}, list: [], uni: null, earn: null };
  try { const v = localStorage.getItem(FNC_VKEY); if (FNC_COLS[v]) S.view = v; } catch (e) { /* 처음은 벌이 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), ym = d => d.slice(2, 4) + "." + d.slice(5, 7);
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: Math.abs(v) >= 100 ? 0 : 1, maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 }) + "%");
  const rate = v => (v == null ? "–" : (v <= -0.05 ? "\u2212" : "") + Math.abs(v).toFixed(1) + "%");
  const times = v => (v == null ? "–" : v.toLocaleString("en-US", { minimumFractionDigits: v < 100 ? 1 : 0, maximumFractionDigits: v < 100 ? 1 : 0 }) + "배");
  const usd = v => (v == null ? "–" : (v < 0 ? "\u2212" : "") + (Math.abs(v) / 1e8).toLocaleString("en-US", { maximumFractionDigits: Math.abs(v) < 1e10 ? 1 : 0 }) + "억 달러");
  const list = a => (a.length ? a.length + "개(" + a.join("·") + ")" : "0개");
  const meta = s => (typeof indexInfo !== "undefined" && indexInfo && Array.isArray(indexInfo.tickers) ? indexInfo.tickers.find(t => t.sym === s) : null) || {};
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r.json(); };
  // 재무 파일이 있는 종목 이름(data/company/index.json 의 fin)을 한 번 읽고, 보이는 종목 것만 받는다. 시가총액·발표일은 없어도 표는 나온다
  async function load() {
    if (D.state === "loading") return; D.state = "loading";
    try {
      if (!D.list.length) { const j = typeof CO !== "undefined" && CO.basicState === "ok" ? CO.basic : await get("data/company/index.json"); if (!j || !Array.isArray(j.fin)) throw new Error("모양"); D.list = j.fin; }
      const u = typeof cmpRel !== "undefined" && cmpRel.uni ? Promise.resolve(cmpRel.uni) : get("data/universe.json");
      const [uni, earn] = await Promise.all([D.uni || u.catch(() => null), D.earn || (typeof window.emvDays === "function" ? window.emvDays().catch(() => null) : null)]);
      D.uni = uni; D.earn = earn; D.state = "ok"; await more();
    } catch (e) { D.state = "failed"; }
    later();
  }
  async function more() {
    const want = order.filter(s => D.list.includes(s) && !D.fin[s]); if (!want.length) return false;
    want.forEach(s => { D.fin[s] = "loading"; });
    await Promise.all(want.map(async s => { try { const c = typeof CO !== "undefined" && CO.fin[s], j = c && c.quarters ? c : await get("data/company/" + encodeURIComponent(s) + "_fin.json"); if (!j || j.sym !== s || !Array.isArray(j.quarters)) throw new Error("모양"); D.fin[s] = j; } catch (e) { D.fin[s] = "failed"; } }));
    return true;
  }
  function rowOf(s) {
    const x = D.uni && Array.isArray(D.uni.items) ? D.uni.items.find(v => v.sym === s && v.type !== "etf") : null, e = D.earn && D.earn.items && D.earn.items[s];
    return fncRow(s, D.fin[s], books[s].rows, { cap: x && x.cap_b > 0 && x.asof ? { usd: x.cap_b * 1e9, date: x.asof } : null, splits: meta(s).splits, earnDays: e && e.days });
  }
  function box() {
    let b = $id("cmpFinBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpFinBox"; b.setAttribute("aria-label", "실적과 주가 배수 견주기");
      const st = make("style"), T = "#cmpFinTable";
      st.textContent = "#cmpFinBox{display:flex;flex-direction:column;gap:10px}#cmpFinBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpFinView{align-self:flex-start}#cmpFinView button{min-height:36px}#cmpFinBox>.wbtn{align-self:flex-start}.fnchit{outline:2px solid var(--ma20)!important;outline-offset:4px;border-radius:4px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th>small{display:block;padding:0 0 9px 12px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th>small.late{color:var(--ma5)}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35;white-space:normal;word-break:keep-all}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th>small{padding-left:8px;font-size:10.5px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px;font-size:11px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "실적 · 주가 배수 (최근 4분기)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpFinView"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "무엇을 견줄지");
      FNC_VIEWS.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset.fncv = v; seg.appendChild(x); }); b.appendChild(seg);
      b.appendChild(cmpScopeSeg("cmpFinScope", "실적 · 주가 배수"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpFinSum", "foot").setAttribute("role", "status");
      const re = put("button", "cmpFinRe", "wbtn"); re.type = "button"; re.textContent = "다시 읽기"; re.hidden = true;
      const t = make("table"); t.id = "cmpFinTable"; t.setAttribute("aria-label", "종목별 최근 4분기 실적과 주가 배수"); put("div", "cmpFinWrap", "tbl").appendChild(t);
      put("p", "cmpFinFoot", "foot");
      b.addEventListener("click", e => {
        const v = e.target.closest("button[data-fncv]"), s = e.target.closest("button[data-fncs]"), o = e.target.closest("button[data-fnco]");
        if (v) { S.view = v.dataset.fncv; if (!FNC_COLS[S.view].some(c => c[0] === S.key)) S.key = "order"; try { localStorage.setItem(FNC_VKEY, S.view); } catch (x) { /* 기억만 못 함 */ } paint(); }
        else if (s) { const k = s.dataset.fncs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-fncs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (e.target.closest("#cmpFinRe")) { Object.keys(D.fin).forEach(k => { if (D.fin[k] === "failed") delete D.fin[k]; }); load(); paint(); }
        else if (o) toFin(o.dataset.fnco);
      });
    }
    const a = ["cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  // 종목 이름 → 기업 정보 "재무" 칸(2026-12-28). openCompany 뒤 80ms 마다 칸 제목을 찾아 화면 위 8px 에 오게 맞추고(0.4초 머물면 끝) 2초 테두리.
  // 3초가 지나거나 사람이 화면을 만지면(wheel · touchstart · keydown · pointerdown) 멈춘다. openCompany 가 없으면 예전처럼 차트 탭
  function toFin(sym) {
    const g = fncGoFin(sym, typeof openCompany === "function"); if (!g) return;
    if (g.how === "chart") { openChart(g.sym); return; }
    openCompany(g.sym);
    const t0 = Date.now(), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; let stop = false, okAt = 0, lit = 0;
    const quit = () => { stop = true; }, end = () => ev.forEach(n => removeEventListener(n, quit));
    const head = () => fncFinHead(document.getElementById("xCoView"), typeof CO === "undefined" ? null : CO.sym, g.sym);
    // 기업 정보 화면은 자료가 올 때마다 통째로 다시 그려지므로 2초 동안 같은 칸을 다시 찾아 테두리를 붙인다
    const flash = () => { const on = Date.now() - lit < 2000, h = on ? head() : null; document.querySelectorAll(".fnchit").forEach(x => { if (x !== h) x.classList.remove("fnchit"); }); if (h) h.classList.add("fnchit"); if (on) setTimeout(flash, 200); };
    setTimeout(() => ev.forEach(n => addEventListener(n, quit, { passive: true })), 0);   // 지금 누른 손가락은 세지 않음
    const step = () => {
      if (stop || Date.now() - t0 > 3000 || typeof CO === "undefined") return end();
      const h = head();
      if (!h) { setTimeout(step, 80); return; }
      if (!lit) { lit = Date.now(); flash(); }
      const off = h.getBoundingClientRect().top - 8, maxY = document.documentElement.scrollHeight - innerHeight, to = Math.max(0, Math.min(maxY, Math.round(scrollY + off)));
      if (Math.abs(to - scrollY) > 1) { scrollTo({ top: to, behavior: "auto" }); okAt = 0; } else if (!okAt) okAt = Date.now(); else if (Date.now() - okAt > 400) return end();
      setTimeout(step, 80);
    };
    setTimeout(step, 80);
  }
  // 표를 못 그렸을 때(읽는 중 · 자료 없음)는 내보내기 칸(cmpexport.js)도 숨긴다
  function paint() {
    if (!draw()) try { if (typeof cmpExpGive === "function") cmpExpGive("fin", { rows: [] }); } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
  }
  function draw() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpFinView button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.fncv === S.view)));
    const t = $id("cmpFinTable"), sum = $id("cmpFinSum"), wrap = $id("cmpFinWrap"), foot = $id("cmpFinFoot"), re = $id("cmpFinRe"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; re.hidden = true;
    if (D.state === "idle") load();
    if (D.state === "loading") { sum.textContent = "재무 자료를 불러오는 중…"; return; }
    if (D.state === "failed") { sum.textContent = "재무 자료 목록(data/company/index.json)을 읽지 못했습니다."; re.hidden = false; return; }
    if (order.some(s => D.list.includes(s) && !D.fin[s])) more().then(x => { if (x) later(); });   // 나중에 관심종목에 넣은 종목
    const all = cmpScopeNow(); if (!all.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const etf = all.filter(s => meta(s).type === "etf"), syms = all.filter(s => !etf.includes(s)), have = syms.filter(s => D.fin[s] && D.fin[s].quarters), bad = syms.filter(s => D.fin[s] === "failed"), none = syms.filter(s => !D.list.includes(s));
    if (syms.some(s => D.fin[s] === "loading")) { sum.textContent = "재무 자료를 불러오는 중…"; return; }
    re.hidden = !bad.length;
    const left = (bad.length ? " 재무 파일을 읽지 못한 종목: " + bad.join("·") + "." : "") + (none.length ? " 재무 자료를 아직 모으지 않은 종목: " + none.join("·") + "." : "");
    if (!have.length) { sum.textContent = (etf.length === all.length ? "ETF 는 회사가 아니라 매출·이익이 없습니다. 주식을 골라 주세요." : "보여 줄 재무 자료가 없습니다.") + left; return; }
    const rows = have.map(rowOf), C = fncCount(rows), cols = FNC_COLS[S.view]; wrap.hidden = false;
    const hr = make("tr");
    cols.forEach(c => {
      const th = make("th"), bt = make("button"), on = S.key === c[0] && c[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.fncs = c[0];
      bt.appendChild(make("span", c[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (c[2]) bt.appendChild(make("small", c[2]));
      bt.setAttribute("aria-label", c[0] === "order" ? "내 순서로 되돌리기" : c[1] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const shown = fncSort(rows, S.key, S.dir);
    shown.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.fnco = x.sym; go.title = x.sym + " 기업 정보 “재무” 칸에서 보기";
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go);
      if (x.end) th.appendChild(make("small", "~" + ym(x.end) + (x.newer ? " *" : ""), x.newer ? "late" : "")); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok && !(S.view === "qtr" && x.qs.some(k => k.yoy != null))) { const td = make("td", "이어진 4개 분기 매출이 모두 있지 않아 셈하지 않음", "soft"); td.colSpan = 4; tr.appendChild(td); return; }
      const cell = (text, small, cls, title) => { const td = make("td", text, "num " + (cls || "")); if (small) td.appendChild(make("small", small)); if (title) td.title = title; tr.appendChild(td); };
      const niCell = () => (x.niYoy != null ? cell(pct(x.niYoy), usd(x.ni), tone(x.niYoy), "최근 4분기 순이익 " + usd(x.ni) + ", 그 앞 4분기 " + usd(x.ni0))
        : cell(x.niWhy || "–", x.ni == null ? "값 없음" : usd(x.ni), "soft", x.niWhy ? "그 앞 4분기가 적자(" + usd(x.ni0) + ")라 증감률을 내지 않음" : ""));
      if (S.view === "qtr") {
        for (let i = 3; i >= 0; i--) {
          const k = x.qs[x.qs.length - 1 - i]; if (!k) { cell("–", "분기 없음", "soft"); continue; }
          cell(pct(k.yoy), k.nim == null ? "–" : rate(k.nim), k.yoy == null ? "soft" : tone(k.yoy), k.end + " 에 끝난 분기. 매출 " + usd(k.rev) + ", 1년 전 같은 분기 " + usd(k.rev0) + ", 순이익 " + usd(k.ni) + " (순이익률 " + rate(k.nim) + ")"
            + (k.wk ? ". 1년 전 분기보다 " + Math.abs(k.wk) + "주 " + (k.wk > 0 ? "깁니다" : "짧습니다") : "") + (k.derived ? ". 연간에서 앞 3개 분기를 뺀 값" : ""));
        }
      } else if (S.view === "earn") {
        cell(pct(x.revYoy), usd(x.rev), tone(x.revYoy), "최근 4분기 매출 " + usd(x.rev) + ", 그 앞 4분기 " + usd(x.rev0));
        const m = (v, v0, w) => (v == null ? cell("–", w + " 공시 값 없음", "soft") : cell(rate(v), v0 == null ? "–" : rate(v0), v < 0 ? "down" : "", "1년 전보다 " + (v0 == null ? "견줄 값 없음" : pct(v - v0).replace("%", "%p"))));
        m(x.opm, x.opm0, "영업이익"); m(x.nim, x.nim0, "순이익"); niCell();
      } else {
        const why = x.split ? "분할 뒤 공시 전" : "주식 수 모름", sh = x.shares, sht = sh ? "주식 수 약 " + (sh.n / 1e8).toFixed(1) + "억 주(" + (sh.how === "eps" ? ym(sh.end) + " 분기 순이익 ÷ EPS" : ymd(sh.end) + " 시가총액 ÷ 그날 종가") + ")" : "";
        if (x.per != null) cell(times(x.per), x.perHow === "eps" ? "EPS " + x.eps.toFixed(2) : "순이익으로", "", x.perHow === "eps" ? "종가 $" + x.px.toFixed(2) + " ÷ 최근 4분기 EPS $" + x.eps.toFixed(2) : "4분기 EPS 를 더할 수 없어 종가 × 주식 수 ÷ 순이익. " + sht);
        else cell(x.loss ? "적자" : "–", x.loss ? "배수 없음" : why, "soft");
        if (x.psr != null) cell(times(x.psr), "매출 " + usd(x.rev).replace(" 달러", ""), "", "종가 × 주식 수 ÷ 최근 4분기 매출. " + sht); else cell("–", why, "soft");
        niCell();
        cell(pct(x.px1y), x.px1y == null ? "1년 기록 없음" : "$" + x.px.toFixed(2), tone(x.px1y), x.pxFrom ? x.pxFrom + " → " + x.pxDay + " 종가" : "");
      }
    });
    const last = rows.map(x => x.pxDay).filter(Boolean).sort().pop(), W = S.view === "qtr" ? fncFlow(rows) : null, wk = rows.filter(x => x.qs.some(k => k.wk)).map(x => x.sym + "(" + x.qs.filter(k => k.wk).map(k => ym(k.end) + " 분기 " + (k.wk > 0 ? "+" : "\u2212") + Math.abs(k.wk) + "주").join(", ") + ")");
    sum.textContent = (W ? (!W.n ? "두 분기를 이어 견줄 수 있는 종목이 없습니다."
      : "최근 분기 매출 증가율이 바로 앞 분기보다 커진 종목 " + list(W.up) + ", 작아진 종목 " + list(W.down) + " / " + W.n + "개. 세 번 내리 커진 종목 " + list(W.up3) + ", 내리 작아진 종목 " + list(W.down3) + ".")
      : S.view === "earn"
      ? "최근 4분기 매출이 1년 전보다 늘어난 종목 " + C.revUp.length + "개 / " + C.revN + "개. 최근 4분기 순이익이 적자인 종목 " + list(C.loss) + "."
      : !C.bothN ? "순이익 증감과 주가 1년을 함께 견줄 수 있는 종목이 없습니다."
      : "지난 1년, 순이익보다 주가가 더 오른(덜 내린) 종목 " + list(C.pxMore) + ", 주가보다 순이익이 더 늘어난(덜 줄어든) 종목 " + list(C.niMore) + " / " + C.bothN + "개.")
      + (C.newer.length ? " * 새로 발표한 " + C.newer.map(x => x.sym + "(" + x.newer.slice(5).replace("-", "/") + ")").join("·") + " 실적은 아직 이 표에 들어 있지 않습니다." : "") + left;
    foot.textContent = (W ? "큰 숫자 = 그 분기 매출이 1년 전 같은 분기보다 몇 % 늘었는지, 작은 글씨 = 그 분기 순이익률(매출 100달러당 남은 순이익). 1년 전 같은 분기와 견주므로 연말처럼 계절을 타는 영향이 줄어듭니다. 색은 매출이 늘었는지(증가율이 0보다 큰지)일 뿐, 앞 분기보다 빨라졌는지는 옆 칸과 견줘 보세요. "
      + (wk.length ? "분기 길이가 1년 전과 다른 종목: " + wk.join("·") + " — 그만큼 매출이 더(또는 덜) 잡혀 있습니다. " : "") + "네 분기뿐인 짧은 기록이라 이 흐름이 이어진다는 뜻이 아닙니다. "
      : S.view === "earn"
      ? "매출·순이익 = 최근 4개 분기 합이 바로 앞 4개 분기 합보다 몇 % 늘었는지(작은 글씨 = 최근 4분기 합). 영업이익률·순이익률 = 매출 100달러당 남긴 돈(작은 글씨 = 1년 전 같은 셈). 앞 4분기가 적자면 증감률을 내지 않습니다. "
      : "PER = 종가가 최근 4분기 주당순이익(EPS)의 몇 배인지, PSR = 회사 전체 값(종가 × 주식 수)이 최근 4분기 매출의 몇 배인지. '순이익으로' = 분할이나 빠진 공시 때문에 EPS 4개를 더할 수 없어 회사 전체 값 ÷ 순이익으로 셈한 근사값. 주식 수는 순이익 ÷ EPS(없으면 시가총액 ÷ 종가)로 되짚은 값이라 몇 %(시가총액으로 되짚은 종목은 10% 안팎까지) 어긋날 수 있습니다. 주가 = 365일 전 종가 대비(배당 미반영). "
        + "배수는 이익이 잠깐 크게 늘거나 줄면 함께 크게 바뀌고 업종마다 보통 수준이 달라, 이 숫자만으로 싸다·비싸다를 말할 수 없습니다. ")
      + "종목 아래 ~26.11 = 표에 든 마지막 분기가 끝난 달. 회사마다 분기가 끝나는 달이 달라 딱 같은 기간은 아닙니다. " + (etf.length ? "ETF(" + etf.join("·") + ")는 회사가 아니라 뺐습니다. " : "")
      + "출처: 회사가 SEC 에 낸 공시 값(data.sec.gov, " + (rows.map(x => D.fin[x.sym].collected_at_kst || "").sort().pop() || "").slice(5, 10).replace("-", "/") + " 받음)" + (last && !W ? ", 저장된 확정 종가 " + ymd(last) : "") + ". 종목 이름을 누르면 그 회사 기업 정보의 “재무” 칸(같은 SEC 값의 분기 · 연간 표)으로 갑니다. 칸을 길게 누르거나 마우스를 올리면 셈에 쓴 값이 보이고, 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 실적일 뿐 예상이 아니며 매수·매도 추천이 아닙니다.";
    try {   // 표 내보내기(cmpexport.js) — 방금 그린 줄을 그대로 넘긴다
      const c = cols.find(k => k[0] === S.key), nm = S.view === "qtr" ? c[1] + " 매출 증가율" : { revYoy: "매출 증가율", niYoy: "순이익 증가율", px1y: "주가 1년 등락" }[S.key] || c[1];
      if (typeof cmpExpGive === "function") cmpExpGive("fin", { view: S.view, scope: cmpScopeName(), sort: S.key === "order" ? "내 순서" : nm + " " + (S.dir < 0 ? "높은" : "낮은") + " 순", left: (etf.length ? " ETF(" + etf.join("·") + ")는 뺌." : "") + left,
        got: (rows.map(x => D.fin[x.sym].collected_at_kst || "").sort().pop() || "").slice(0, 10), rows: shown.map(x => Object.assign({ date: x.pxDay }, x)) });
    } catch (e) { /* 내보내기 칸이 실패해도 표는 그대로 둔다 */ }
    return true;
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); }, true);
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
