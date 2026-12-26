// ecomove.js — 차트 탭 "경제 발표 날 움직임" 칸 (2026-12-22 개발 작업).
// 물가(CPI·PCE)·고용보고서·연준(FOMC) 발표가 있던 날 이 종목의 종가가 몇 % 움직였는지 발표마다 막대로 보이고, 발표가 없던 평소 하루와 크기를 견준다. 다음 발표가 언제인지(한국시간)와 관심종목 비교도 함께 보인다.
// 발표일: data/econ_days.json(미국 노동통계국·경제분석국·연준 공식 일정), 가격: 저장된 확정 일봉(분할 조정, 배당 미반영). 커넥터는 부르지 않는다.
// 크기를 세기만 한다 — 다음 발표의 방향·폭 예측, 점수, 매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// reach.js 다음에 불러온다(movesize.js 의 mvReturns·mvMed, volspike.js 의 vspWilson, earnmove.js 의 emvDays 를 쓴다). ecmMoves·ecmStats·ecmNext·ecmKst 는 node 로 테스트할 수 있다.
const ECM_KINDS = [["cpi", "물가(CPI)"], ["jobs", "고용"], ["fomc", "연준(FOMC)"], ["pce", "물가(PCE)"]], ECM_NMIN = 10, ECM_USUAL_MIN = 60, ECM_SHOW = 8;   // 표시용 관습값
// 발표마다 그날(장이 쉬었으면 다음 거래일)의 등락. items = [{d, ref}], rows = 오래된 날이 앞인 일봉
function ecmMoves(items, rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && x.c > 0), out = []; if (R.length < 2) return out;
  (Array.isArray(items) ? items : []).forEach(e => {
    if (e.d < R[0].d || e.d > R[R.length - 1].d) return;
    const i = R.findIndex(r => r.d >= e.d); if (i < 1) return;
    const p = R[i - 1].c;
    out.push({ d: e.d, ref: e.ref || "", et: e.time_et || "", day: R[i].d, moved: R[i].d !== e.d, r: (R[i].c / p - 1) * 100, gap: R[i].o > 0 ? (R[i].o / p - 1) * 100 : null, next: i + 1 < R.length ? (R[i + 1].c / R[i].c - 1) * 100 : null });
  });
  return out;
}
// 네 가지 발표의 반응일을 모두 뺀 날들의 |등락률| 가운데 값 = 평소 하루. over = 평소보다 크게 움직인 발표 수(평소라면 절반쯤)
function ecmStats(kinds, rows, H) {
  H = H || { mvReturns, mvMed, vspWilson };
  const L = {}, skip = new Set(); ECM_KINDS.forEach(([k]) => { L[k] = ecmMoves(kinds[k] && kinds[k].items, rows); L[k].forEach(x => skip.add(x.day)); });
  const rets = H.mvReturns(rows), U = rets.filter(x => !skip.has(x.d)).map(x => Math.abs(x.r)), usual = U.length >= ECM_USUAL_MIN ? H.mvMed(U) : null, out = { usual, usualDays: U.length, kinds: {} };
  ECM_KINDS.forEach(([k]) => { const l = L[k], n = l.length, med = H.mvMed(l.map(x => Math.abs(x.r))), over = usual == null ? null : l.filter(x => Math.abs(x.r) > usual).length;
    out.kinds[k] = { list: l, n, med, times: usual > 0 && med != null ? med / usual : null, up: l.filter(x => x.r > 0).length, down: l.filter(x => x.r < 0).length, over, ci: over != null && n >= ECM_NMIN ? H.vspWilson(over, n) : null, next: H.mvMed(l.filter(x => x.next != null).map(x => Math.abs(x.next))) }; });
  return out;
}
// 평소와 다르다고 볼 수 있는지: 95% 구간이 50% 를 벗어날 때만
function ecmVerdict(k) { return k.n < ECM_NMIN ? "few" : !k.ci ? "none" : k.ci[0] > 0.5 ? "more" : k.ci[1] < 0.5 ? "less" : "same"; }
// 미국 동부 날짜·시각 → UTC 밀리초(서머타임은 브라우저의 시간대 자료로 맞춘다)
function ecmAt(d, et) {
  const [h, m] = et.split(":").map(Number), f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });
  for (const off of [4, 5]) { const t = Date.parse(d + "T00:00:00Z") + (h + off) * 3600000 + m * 60000; if (+f.format(new Date(t)) === h) return t; }
  return NaN;
}
function ecmKst(t) { const k = new Date(t + 9 * 3600000), s = k.toISOString(); return +s.slice(5, 7) + "/" + +s.slice(8, 10) + "(" + "일월화수목금토"[k.getUTCDay()] + ") " + s.slice(11, 16); }
// 지금 뒤의 첫 발표
function ecmNext(kind, now) { const e = (kind && kind.items || []).map(x => ({ d: x.d, ref: x.ref, t: ecmAt(x.d, x.time_et || kind.time_et) })).find(x => x.t > now); return e || null; }
// "2025-10" → "10월분", 두 달치를 함께 낸 "2025-10~11" → "10·11월분"
function ecmRef(r) { return r ? r.slice(5).split("~").map(Number).join("·") + "월분" : ""; }
// PCE 가 없던 옛 파일이 브라우저에 남아 있어도 나머지 발표는 그대로 보이게 빈 칸을 채운다
function ecmFill(j) { if (j && j.kinds && !j.kinds.pce) j.kinds.pce = { time_et: "08:30", items: [] }; return j; }
// 그 발표의 반응일에 함께 나온 다른 발표, 그리고 바로 앞 거래일의 연준 발표(전날 오후 결과의 여파가 섞일 수 있음)
function ecmNear(kinds, k, x, rows) {
  const out = [], i = rows.findIndex(r => r.d === x.day), before = i > 0 ? rows[i - 1].d : "";
  ECM_KINDS.forEach(([q, t]) => { if (q !== k && kinds[q].list.some(y => y.day === x.day)) out.push("같은 날 " + t + " 발표"); });
  if (k !== "fomc" && kinds.fomc.list.some(y => y.day === before)) out.push("전날 연준 발표");
  return out;
}
if (typeof module !== "undefined") module.exports = { ecmRef, ecmFill, ecmNear, ECM_KINDS, ecmMoves, ecmStats, ecmVerdict, ecmAt, ecmKst, ecmNext };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-econ-kind", F = { state: "idle", data: null, earn: null }; let kind = "cpi", all = false;
  try { const v = localStorage.getItem(KEY); if (ECM_KINDS.some(x => x[0] === v)) kind = v; } catch (e) { /* 처음 값으로 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => Math.round(r * 100) + "%", nameOf = k => ECM_KINDS.find(x => x[0] === k)[1];
  async function load() {
    F.state = "loading";
    try { const r = await fetch("data/econ_days.json"); if (!r.ok) throw new Error(String(r.status)); const j = ecmFill(await r.json()); if (!j || !j.kinds || !ECM_KINDS.every(([k]) => j.kinds[k] && Array.isArray(j.kinds[k].items))) throw new Error("모양"); F.data = j; F.state = "ok"; }
    catch (e) { F.state = "failed"; }
    try { if (typeof window.emvDays === "function") F.earn = (await window.emvDays()).items; } catch (e) { /* 실적과 겹친 날 표시만 빠진다 */ }
    paint();
  }
  function make() {
    const st = document.createElement("style"), B = "#chartEcm";
    st.textContent = B + "{align-items:stretch}" + B + " .ecbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .ech{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " .seg{align-self:flex-start;background:var(--bg)}" + B + " .seg button{min-height:40px;padding:6px 8px;white-space:nowrap}" + B + " .wbtn{align-self:flex-start}"
      + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:30%}" + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}"
      + B + " .ecl{display:flex;flex-direction:column;gap:9px;margin:4px 0}" + B + " .ecr{display:grid;grid-template-columns:64px minmax(0,1fr) 62px;gap:2px 8px;align-items:center;font-size:13px}" + B + " .ecr>.num:nth-child(3){text-align:right;font-weight:600}" + B + " .ecr small{grid-column:2/-1}"
      + B + " .ect{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}" + B + " .ect::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}" + B + " .ect i{position:absolute;top:0;bottom:0}" + B + " .ect i.up{left:50%;background:var(--up)}" + B + " .ect i.down{right:50%;background:var(--down)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartEcm"; box.className = "cdd"; box.setAttribute("aria-label", "경제 발표 날 움직임");
    box.addEventListener("click", e => {
      const b = e.target.closest("[data-ecm]"), m = e.target.closest("[data-ecmall]"); if (!b && !m) return;
      if (b) { kind = b.dataset.ecm; all = false; try { localStorage.setItem(KEY, kind); } catch (x) { /* 기억만 못 함 */ } } else all = !all;
      paint(); const f = box.querySelector(b ? '[data-ecm="' + kind + '"]' : "[data-ecmall]"); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartRch", "chartDsp", "chartLev", "chartHold", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartEcm") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    if (F.state === "idle") { box.hidden = true; load(); return; }
    if (F.state === "loading") { box.hidden = true; return; }
    box.hidden = false; box.textContent = ""; add(box, "b", "경제 발표 날 움직임 · " + sym);
    if (F.state === "failed") { add(box, "p", "발표일 파일(data/econ_days.json)을 읽지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    const D = F.data.kinds, S = ecmStats(D, b.rows), K = S.kinds[kind], nm = nameOf(kind), V = ecmVerdict(K), big = add(box, "p", "", "ecbig");
    if (!K.n) big.textContent = "저장된 일봉 기간 안에 " + nm + " 발표가 없습니다.";
    else big.textContent = nm + " 발표 날은 보통 ±" + K.med.toFixed(1) + "%" + (K.times == null ? "" : " = 평소 하루의 " + K.times.toFixed(1) + "배") + (K.n < ECM_NMIN ? " (표본 부족)" : "");
    const g = add(box, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "발표 고르기"); ECM_KINDS.forEach(([k, t]) => { const x = add(g, "button", t); x.type = "button"; x.dataset.ecm = k; x.setAttribute("aria-pressed", String(k === kind)); });
    const N = ecmNext(D[kind], Date.now()), refName = ecmRef;
    add(box, "p", N ? "다음 " + nm + " 발표: " + ecmKst(N.t) + " 한국시간" + (N.ref ? " · " + refName(N.ref) : "") + "." : "다음 발표 날짜가 아직 자료에 없습니다.", N ? "" : "cddw");
    if (K.n) {
      add(box, "p", K.n + "번 중 오른 날 " + K.up + "번 · 내린 날 " + K.down + "번." + (S.usual == null ? " 발표 없는 날이 " + S.usualDays + "일뿐이라 평소와 견주지 못했습니다." : " 평소 하루(±" + S.usual.toFixed(1) + "%)보다 크게 움직인 것은 " + K.over + "번" + (K.ci ? "(" + per(K.over / K.n) + ", 95% 구간 " + per(K.ci[0]) + "~" + per(K.ci[1]) + ")" : "") + "입니다. 평소와 같다면 절반쯤 나옵니다."));
      const say = { few: "발표가 " + K.n + "번뿐이라 표본이 부족합니다. 한두 번의 큰 움직임에 좌우된 값입니다.", same: "95% 구간에 50%가 들어 있어, 이 기록만으로는 평소보다 크게 움직인다고 말하기 어렵습니다.", more: "이 기록에서는 평소보다 크게 움직인 날이 더 많았습니다. 여러 발표·종목을 함께 견주면 우연히 이렇게 나오기도 하며, 다음에도 그렇다는 뜻은 아닙니다.", less: "이 기록에서는 평소보다 작게 움직인 날이 더 많았습니다. 여러 발표·종목을 함께 견주면 우연히 이렇게 나오기도 하며, 다음에도 그렇다는 뜻은 아닙니다." }[V];
      if (say) add(box, "p", say, V === "few" || V === "same" ? "cddw" : "");
    }
    const tbl = (label, heads) => { const t = add(box, "table"); t.setAttribute("aria-label", label); const hr = add(add(t, "thead"), "tr"); heads.forEach(h => { add(hr, "th", h).scope = "col"; }); return add(t, "tbody"); };
    const size = (tr, k) => { const td = add(tr, "td", k.med == null ? "–" : "±" + k.med.toFixed(1) + "%", "num"); if (k.times != null) add(td, "small", "평소의 " + k.times.toFixed(1) + "배"); };
    add(box, "p", "네 가지 발표 견주기", "ech"); const tb = tbl("발표 종류마다 움직임 크기", ["발표", "그날", "다음 날", "평소보다 큼"]);
    ECM_KINDS.forEach(([k, t]) => { const x = S.kinds[k], tr = add(tb, "tr"), th = add(tr, "th", t); if (k === kind) tr.dataset.on = "1"; th.scope = "row"; add(th, "small", x.n + "번" + (x.n < ECM_NMIN ? " · 표본 부족" : "")); size(tr, x); const n = add(tr, "td", x.next == null ? "–" : "±" + x.next.toFixed(1) + "%", "num"); if (S.usual > 0 && x.next != null) add(n, "small", "평소의 " + (x.next / S.usual).toFixed(1) + "배"); add(tr, "td", x.over == null || !x.n ? "–" : x.over + "/" + x.n + "번", "num"); });
    if (K.n) {
      const react = {}, R = b.rows.filter(r => r && !r.live), ed = F.earn && Object.prototype.hasOwnProperty.call(F.earn, sym) && F.earn[sym].days || []; ed.forEach(e => { const i = R.findIndex(r => (e.when === "after" ? r.d > e.d : r.d >= e.d)); if (i >= 0) react[R[i].d] = 1; });
      add(box, "p", nm + " 발표마다", "ech"); const L = K.list.slice().reverse(), top = Math.max(1, ...L.map(x => Math.abs(x.r))), wrap = add(box, "div", null, "ecl");
      (all ? L : L.slice(0, ECM_SHOW)).forEach(x => { const r = add(wrap, "div", null, "ecr"); add(r, "span", ymd(x.d), "num"); const t = add(r, "div", null, "ect"); t.setAttribute("aria-hidden", "true"); add(t, "i", null, x.r < 0 ? "down" : "up").style.width = (Math.abs(x.r) / top * 50).toFixed(1) + "%"; add(r, "span", pct(x.r), "num " + tone(x.r));
        add(r, "small", [refName(x.ref), x.moved ? "휴장일 발표라 " + ymd(x.day) + " 등락" : "", x.gap == null || kind === "fomc" ? "" : x.et >= "09:30" ? "장중 " + x.et + " 발표" : "시가 " + pct(x.gap), x.next == null ? "" : "다음 날 " + pct(x.next), react[x.day] ? "실적 발표 뒤 첫 거래일과 겹침" : ""].concat(ecmNear(S.kinds, kind, x, R)).filter(Boolean).join(" · ")); });
      if (L.length > ECM_SHOW) { const m = add(box, "button", all ? "최근 " + ECM_SHOW + "번만 보기" : "지난 발표 " + L.length + "번 모두 보기", "wbtn"); m.type = "button"; m.dataset.ecmall = "1"; m.setAttribute("aria-expanded", String(all)); }
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목의 " + nm + " 발표 날", "ech"); const t2 = tbl("관심종목마다 발표 날 움직임 크기", ["종목", "그날", "평소 하루", "평소보다 큼"]); let few = false;
      list.forEach(s => { const Q = s === sym ? S : ecmStats(D, books[s].rows), x = Q.kinds[kind], tr = add(t2, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1"; if (x.n < ECM_NMIN) { few = true; add(th, "small", x.n + "번 · 표본 부족"); } size(tr, x); add(tr, "td", Q.usual == null ? "–" : "±" + Q.usual.toFixed(1) + "%", "num"); add(tr, "td", x.over == null || !x.n ? "–" : x.over + "/" + x.n + "번", "num"); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 종목끼리는 같은 날 함께 움직여 서로 독립된 기록이 아닙니다." + (few ? " 기록이 짧은 종목은 지나온 시기가 달라 그대로 견주기 어렵습니다." : ""));
    }
    const R0 = b.rows.filter(r => r && !r.live);
    add(box, "small", "그날 = 전 거래일 종가에서 발표일 종가까지, 다음 날 = 발표일 종가에서 그다음 종가까지. ± 값은 방향 없는 크기의 가운데 값이고, 평소 하루는 네 가지 발표가 모두 없던 " + S.usualDays + "거래일로 셈했습니다. 물가·고용은 개장 전(미국 동부 8:30, PCE 가운데 2025-12-05 · 2026-01-22 는 장중 10:00), 연준은 장중(14:00)에 나와 연준의 '그날'에는 발표 전 움직임도 섞여 있습니다. 그날의 다른 뉴스 영향도 나누지 못합니다. PCE 는 개인소득·지출 발표에 든 물가로, 같은 시각에 국내총생산(GDP)이 함께 나온 날도 있습니다. 2025년 10월분 CPI·고용은 미국 정부 업무 중단으로 발표되지 않았고, PCE 10·11월분은 2026-01-22 에 함께 나왔습니다. 2027년 연준 날짜는 잠정입니다. 발표일: 미국 노동통계국·연준 공식 일정(" + (F.data.collected_at_kst || "시각 미확인") + " 한국시간 확인), 미국 경제분석국 공식 일정(" + (D.pce.collected_at_kst || "시각 미확인") + " 확인), 가격: 저장된 확정 일봉 " + R0[0].d + " ~ " + R0[R0.length - 1].d + "(분할 조정, 배당 미반영). 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.");
  }
  window.paintChartEcm = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
