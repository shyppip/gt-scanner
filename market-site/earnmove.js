// earnmove.js — 차트 탭 "실적 발표 때 움직임" 칸 (2026-12-22 개발 작업).
// 지난 실적 발표 바로 다음 정규장에서 종가가 몇 % 움직였는지 발표마다 막대로 보여 주고, 그 종목의 평소 하루(가운데 값)와 견준다.
// 발표일은 data/earn_days.json(SEC 8-K 항목 2.02 의 접수 시각), 가격은 저장된 확정 일봉(분할 조정, 배당 미반영)만 쓴다. 커넥터는 부르지 않는다.
// 지난 일을 적기만 한다 — 다음 발표의 방향·폭 예측, 확률, 점수, 매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// movesize.js(mvReturns·mvMed) 다음에 불러온다. emvMoves·emvSummary 는 node 로 테스트할 수 있다.
const EMV_MAX = 8, EMV_USUAL = 252, EMV_USUAL_MIN = 60, EMV_AFTER = 5, EMV_OLD_DAYS = 100;   // 표시용 관습값
// days = [{d:"YYYY-MM-DD"(미국 동부), when:"after"|"before"|"during"}] , rows = 오래된 날이 앞인 일봉
// 장 마감 뒤 발표: 다음 거래일 종가 ÷ 발표일 종가. 개장 전·장중 발표: 발표일 종가 ÷ 전 거래일 종가. (렌즈 탭 l2EarnMoves 와 같은 뜻)
function emvMoves(days, rows, max) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && x.c > 0), at = {}, out = [];
  R.forEach((x, i) => { at[x.d] = i; });
  (Array.isArray(days) ? days : []).slice().sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, max || EMV_MAX).forEach(e => {
    const i = at[e.d], base = { d: e.d, when: e.when };
    if (i == null) { if (R.length && e.d > R[R.length - 1].d) out.push(Object.assign(base, { wait: true })); return; }   // 저장 일봉보다 새 발표만 "기다리는 중", 옛 발표는 뺀다
    const a = e.when === "after" ? i : i - 1, b = a + 1;
    if (a < 0) return;
    if (b >= R.length) { out.push(Object.assign(base, { wait: true })); return; }
    out.push(Object.assign(base, { wait: false, day: R[b].d, move: (R[b].c / R[a].c - 1) * 100, gap: R[b].o > 0 ? (R[b].o / R[a].c - 1) * 100 : null,
      next: b + EMV_AFTER < R.length ? (R[b + EMV_AFTER].c / R[b].c - 1) * 100 : null }));
  });
  return out;
}
// 평소 하루 = 최근 EMV_USUAL 거래일 |등락률| 의 가운데 값(실적 발표 뒤 첫 거래일은 뺀다)
function emvSummary(list, rets) {
  const L = list.filter(x => !x.wait), abs = L.map(x => Math.abs(x.move)), n = L.length;
  const skip = new Set(L.map(x => x.day)), U = (rets || []).slice(-EMV_USUAL).filter(x => !skip.has(x.d)).map(x => Math.abs(x.r)).sort((a, b) => a - b);
  const mid = a => (a.length ? (a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null);
  const usual = U.length >= EMV_USUAL_MIN ? mid(U) : null, med = mid(abs.slice().sort((a, b) => a - b));
  return { n, up: L.filter(x => x.move > 0).length, down: L.filter(x => x.move < 0).length, med, top: n ? L[abs.indexOf(Math.max(...abs))] : null,
    usual, usualDays: U.length, times: usual > 0 && med != null ? med / usual : null, over: usual != null ? abs.filter(x => x > usual).length : null };
}
if (typeof module !== "undefined") module.exports = { emvMoves, emvSummary };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const F = { state: "idle", data: null };
  const pct = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", ymd = d => d.slice(2).replace(/-/g, "/");
  const cls = v => (v < 0 ? "down" : v > 0 ? "up" : "");
  let days = null;   // 비교 탭 표(earncmp.js)·렌즈 탭(lens2.js)도 이 한 번 받은 것을 같이 쓴다. 실패하면 다음에 다시 받는다
  window.emvDays = () => days || (days = (async () => { const r = await fetch("data/earn_days.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.items) throw new Error("모양"); return j; })().catch(e => { days = null; throw e; }));
  async function load() {
    F.state = "loading";
    try { F.data = await window.emvDays(); F.state = "ok"; }
    catch (e) { F.state = "failed"; }
    paint();
  }
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartEm{align-items:stretch}#chartEm .wbtn{align-self:flex-start}#chartEm .embig{font-size:15px;color:var(--ink);font-weight:500}#chartEm .eml{display:flex;flex-direction:column;gap:9px;margin:6px 0}"
      + "#chartEm .emr{display:grid;grid-template-columns:64px minmax(0,1fr) 62px;gap:2px 8px;align-items:center;font-size:13px}#chartEm .emr>.num:nth-child(3){text-align:right;font-weight:600}"
      + "#chartEm .emt{position:relative;height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartEm .emt::after{content:\"\";position:absolute;left:50%;top:0;bottom:0;width:1px;background:var(--muted)}"
      + "#chartEm .emt i{position:absolute;top:0;bottom:0}#chartEm .emt i.up{left:50%;background:var(--up)}#chartEm .emt i.down{right:50%;background:var(--down)}"
      + "#chartEm .emr small{grid-column:2/-1}#chartEm .emr .emw{grid-column:2/-1;color:var(--ma5);font-size:12.5px}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartEm"; box.className = "cdd"; box.setAttribute("aria-label", "실적 발표 때 움직임"); return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = document.getElementById("chartMv") || document.getElementById("chartUd") || document.getElementById("chartDd"); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartEm") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    if (F.state === "idle") { box.hidden = true; load(); return; }
    if (F.state === "loading") { box.hidden = true; return; }
    box.textContent = "";
    const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
    const it = F.state === "ok" && Object.prototype.hasOwnProperty.call(F.data.items, sym) ? F.data.items[sym] : null;
    if (F.state === "ok" && !it) { box.hidden = true; return; }   // ETF 이거나 아직 발표일을 모으지 않은 종목
    box.hidden = false; add(box, "b", "실적 발표 때 움직임 · " + sym);
    if (F.state === "failed") { add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못했습니다. 페이지를 다시 열어 주세요.", "cddw"); return; }
    const L = emvMoves(it.days, b.rows, EMV_MAX), S = emvSummary(L, typeof mvReturns === "function" ? mvReturns(b.rows) : []);
    if (!S.n) add(box, "p", "저장된 일봉 기간 안에 견줄 실적 발표가 없습니다.", "cddw");
    else {
      add(box, "p", "실적 발표 직후 하루는 보통 ±" + S.med.toFixed(1) + "%" + (S.times == null ? "" : " = 평소 하루의 " + S.times.toFixed(1) + "배"), "embig");
      add(box, "p", "최근 " + S.n + "번 중 오른 날 " + S.up + "번 · 내린 날 " + S.down + "번. 가장 큰 움직임은 " + ymd(S.top.d) + " 발표 뒤 " + pct(S.top.move) + "."
        + (S.usual == null ? "" : " 평소 하루(±" + S.usual.toFixed(1) + "%)보다 크게 움직인 것은 " + S.over + "번."));
      if (S.n < 10) add(box, "p", "발표가 " + S.n + "번뿐이라 표본이 적습니다. 다음 발표도 이만큼 움직인다는 뜻이 아닙니다.", "cddw");
    }
    const wrap = add(box, "div", null, "eml"), top = Math.max(1, ...L.filter(x => !x.wait).map(x => Math.abs(x.move)));
    L.forEach(x => {
      const r = add(wrap, "div", null, "emr"); add(r, "span", ymd(x.d), "num");
      if (x.wait) { add(r, "span", "발표 뒤 첫 거래일 종가가 아직 저장되지 않음", "emw"); return; }
      const t = add(r, "div", null, "emt"); t.setAttribute("aria-hidden", "true"); add(t, "i", null, cls(x.move)).style.width = (Math.abs(x.move) / top * 50).toFixed(1) + "%";
      add(r, "span", pct(x.move), "num " + cls(x.move));
      add(r, "small", [x.when === "after" ? "마감 뒤 발표" : x.when === "before" ? "개장 전 발표" : "장중 발표", x.gap == null ? "" : "시가 " + pct(x.gap), x.next == null ? "" : "이후 " + EMV_AFTER + "일 " + pct(x.next)].filter(Boolean).join(" · "));
    });
    const m = F.data.collected_at_kst || "", age = m ? (Date.now() - Date.parse(m.replace(" ", "T") + ":00+09:00")) / 86400000 : null;
    if (age > EMV_OLD_DAYS) add(box, "p", "발표일을 확인한 지 " + Math.floor(age) + "일이 지나 그 뒤의 발표가 빠져 있을 수 있습니다.", "cddw");
    if (it.left_out) add(box, "small", "뺀 공시: " + it.left_out + ".");
    add(box, "small", "막대 = 발표 직전 정규장 종가에서 발표 뒤 첫 정규장 종가까지, 날짜 = 발표일(미국 동부), 시가 = 같은 기준에서 그날 시작 가격까지, 이후 5일 = 그 종가에서 5거래일 뒤 종가까지. ±값은 오름·내림 구분 없는 크기의 가운데 값, 평소 하루는 최근 1년에서 발표 직후 날을 뺀 "
      + S.usualDays + "거래일. 발표일: SEC 8-K 접수 시각(" + (m || "시각 미확인") + " 한국시간 확인), 가격: 저장된 확정 일봉 " + b.rows[0].d + "부터(분할 조정, 배당 미반영). 지난 기록일 뿐 예측이나 매수·매도 추천이 아닙니다.");
    const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartEmGo";   // 누르면 earncmp.js 가 연다
    if (typeof window.epaPaint === "function") { try { window.epaPaint(box, sym, F.data.items); } catch (e) { /* 발표 앞뒤 흐름(earnpath.js)만 빠진다 */ } }
  }
  window.paintChartEm = paint;
  // app.js 의 render() 가 부르는 paintChartMon(updown.js·movesize.js 가 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
