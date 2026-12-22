// movesize.js — 차트 탭 "오늘 움직임, 평소와 견주면" 칸 (2026-12-22 개발 작업).
// 지금 보는 종목의 이번 등락률이 그 종목의 지난 하루 등락률(절댓값)들 가운데 얼마나 큰 편인지 센다: 평소 하루(가운데 값)의 몇 배인지, 이만큼 이상 움직인 날이 며칠이었는지, 크기별 날 수 막대.
// 이번 움직임 = watchnow.js 가 받아 둔 지금 가격의 등락률(6시간 안), 없으면 저장된 마지막 거래일의 등락률. 커넥터를 새로 부르지 않는다. 그날 자신은 비교 대상에서 뺀다.
// 지난 기록을 세기만 한다 — 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// compare.js(cmpDdRows·cddGoTo)·updown.js 다음에 불러온다. mvPickN·mvMed·mvReturns·mvSubject·mvSize·mvBins 는 node 로 테스트할 수 있다.
const MV_CHOICES = [126, 252, 0], MV_MIN = 60, MV_KEEP = 6 * 3600000, MV_SHORT = 20;   // 표시용 관습값(60일 미만이면 세지 않음)
const mvPickN = v => (MV_CHOICES.indexOf(+v) >= 0 && v !== null && v !== "" ? +v : 252);
function mvMed(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// 확정 일봉 → [{d, r(%)}] (오래된 날이 앞). 확정 전 봉(live)과 이상한 값은 뺀다
function mvReturns(rows) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0), out = [];
  for (let i = 1; i < R.length; i++) out.push({ d: R[i].d, r: (R[i].c / R[i - 1].c - 1) * 100 });
  return out;
}
// 이번 움직임을 고른다. g = watchNowGet 의 {price, at, live, pct, basis}, day = g.at 의 미국 날짜, session = "정규장" 등
// 돌려주는 past = 비교할 지난 날들(이번 움직임이 들어 있는 날과 그 뒤는 뺌)
function mvSubject(rets, g, now, day, session) {
  if (g && g.pct != null && isFinite(g.pct) && g.at > 0 && now - g.at <= MV_KEEP && Math.abs(g.pct) <= 40) {
    const whole = g.basis === "전일 종가 대비";   // 하루 움직임. "정규장 종가 대비"면 시간외 몫만이라 하루 전체와 바로 견줄 수 없다
    return { now: true, r: g.pct, at: g.at, live: !!g.live, whole, open: whole && session !== "애프터마켓" && session !== "야간", session, past: whole ? rets.filter(x => x.d < day) : rets.slice() };
  }
  if (!rets.length) return null;
  const last = rets[rets.length - 1];
  return { now: false, r: last.r, d: last.d, whole: true, open: false, past: rets.slice(0, -1) };
}
// 지난 n 일(0 이면 전체)과 견준다
function mvSize(past, r, n) {
  const P = n ? past.slice(-n) : past.slice(), abs = P.map(x => Math.abs(x.r)), a = Math.abs(r);
  const out = { days: P.length, from: P.length ? P[0].d : null, to: P.length ? P[P.length - 1].d : null, r, a };
  if (P.length < MV_MIN) return Object.assign(out, { short: true });
  const med = mvMed(abs), ge = abs.filter(x => x >= a).length;
  let last = null; for (let i = P.length - 1; i >= 0; i--) if (abs[i] >= a) { last = P[i]; break; }
  return Object.assign(out, { short: false, med, med20: mvMed(abs.slice(-MV_SHORT)), times: med > 0 ? a / med : null, ge, less: (P.length - ge) / P.length * 100,
    same: P.filter(x => Math.abs(x.r) >= a && (r < 0 ? x.r < 0 : x.r > 0)).length, last, bins: mvBins(abs, a, med) });
}
// 크기별 날 수: 평소(가운데 값)에 맞춰 칸 너비를 0.5·1·2·3·5% 중에서 고르고 6칸(마지막 칸은 그 이상 전부)
function mvBins(abs, a, med) {
  const w = [0.5, 1, 2, 3, 5].find(x => x >= med * 0.7) || 5, K = 6, at = v => Math.min(K - 1, Math.floor(v / w + 1e-9)), c = new Array(K).fill(0);
  abs.forEach(v => { c[at(v)]++; });
  return c.map((n, i) => ({ lo: i * w, hi: i === K - 1 ? null : (i + 1) * w, n, me: i === at(a) }));
}
if (typeof module !== "undefined") module.exports = { mvPickN, mvMed, mvReturns, mvSubject, mvSize, mvBins, MV_MIN };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let span = 252, key = ""; try { span = mvPickN(localStorage.getItem("chart-mv-n")); } catch (e) {}
  const pct = (v, k) => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(k == null ? 2 : k) + "%", spanName = n => (n === 126 ? "6개월" : n === 252 ? "1년" : "전체");
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const etDay = ms => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); } catch (e) { return ""; } };
  const nowOf = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
  const keyOf = sym => { const g = nowOf(sym); return sym + "|" + (g && Date.now() - g.at <= MV_KEEP ? g.at + "|" + g.price : ""); };
  function make() {
    const st = document.createElement("style");
    st.textContent = "#chartMv{align-items:stretch}#chartMv .seg{align-self:flex-start;background:var(--bg)}#chartMv .seg button{min-height:36px}#chartMv .mvbig{font-size:15px;color:var(--ink);font-weight:500}"
      + "#chartMv .mvb{display:flex;flex-direction:column;gap:5px;margin:4px 0}#chartMv .mvr{display:grid;grid-template-columns:64px minmax(0,1fr) 46px;gap:8px;align-items:center;font-size:12.5px;color:var(--soft)}"
      + "#chartMv .mvr .num:last-child{text-align:right}#chartMv .mvt{height:12px;border-radius:4px;background:var(--bg);overflow:hidden}#chartMv .mvt i{display:block;height:100%;border-radius:4px;background:var(--muted)}"
      + "#chartMv .mvr.me{color:var(--ink);font-weight:600}#chartMv .mvr.me .mvt i{background:var(--ma20)}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartMv"; box.className = "cdd"; box.setAttribute("aria-label", "오늘 움직임을 평소와 견줌");
    box.addEventListener("click", e => { const b = e.target.closest("button[data-mvn]"); if (!b) return; span = mvPickN(b.dataset.mvn); try { localStorage.setItem("chart-mv-n", String(span)); } catch (x) {} paint(); const f = box.querySelector('[data-mvn="' + span + '"]'); if (f) f.focus({ preventScroll: true }); });
    return box;
  }
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = document.getElementById("chartUd") || document.getElementById("chartMon") || document.getElementById("chartDd"); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartMv") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; return; }
    key = keyOf(sym); const g = nowOf(sym), rets = mvReturns(b.rows);
    const S = mvSubject(rets, g, Date.now(), g ? etDay(g.at) : "", g && typeof rtSession === "function" ? rtSession(g.at) : "");
    box.hidden = !S; if (!S) return; box.textContent = "";
    const add = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
    const Z = mvSize(S.past, S.r, span), what = S.now ? (S.whole ? "오늘" : "시간외") : S.d.slice(5).replace("-", "/");
    add(box, "b", (S.now ? (S.whole ? "오늘 움직임" : "시간외 움직임") : "마지막 거래일 움직임") + ", 평소와 견주면 · " + sym);
    const seg = add(box, "div", null, "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "견줄 기간");
    MV_CHOICES.forEach(n => { const x = add(seg, "button", spanName(n)); x.type = "button"; x.dataset.mvn = String(n); x.setAttribute("aria-pressed", String(n === span)); });
    if (Z.short) { add(box, "p", "표본 부족: 견줄 지난 거래일이 " + Z.days + "일뿐입니다(" + MV_MIN + "일 이상이어야 셉니다).", "cddw"); }
    else {
      const p = add(box, "p", what + " ", "mvbig"); add(p, "span", pct(S.r), "num " + (S.r < 0 ? "down" : S.r > 0 ? "up" : ""));
      p.appendChild(document.createTextNode(Z.times == null ? "" : " = 평소 하루의 " + Z.times.toFixed(1) + "배"));
      add(box, "p", "평소 하루(가운데 값)는 ±" + Z.med.toFixed(2) + "%, 최근 " + MV_SHORT + "거래일만 보면 ±" + Z.med20.toFixed(2) + "%.");
      add(box, "p", "지난 " + Z.days + "거래일 중 이만큼 이상 움직인 날 " + Z.ge + "일" + (Z.ge ? "(" + (Z.ge / Z.days * 100).toFixed(0) + "%)" + (S.r ? ", 그중 같은 방향 " + Z.same + "일" : "") + ". 가장 최근은 " + Z.last.d.slice(2).replace(/-/g, "/") + " " + pct(Z.last.r) + "." : " — 이 기간에 가장 큰 움직임입니다."));
      if (S.now && !S.whole) add(box, "p", "정규장 종가 뒤의 시간외 몫만이라, 하루 전체 움직임인 평소 값과 바로 견주기 어렵습니다.", "cddw");
      else if (S.now && !S.open) add(box, "p", "정규장이 끝난 뒤의 가격까지 든 값이라, 정규장 종가끼리 견준 평소 값과 조금 다를 수 있습니다.", "cddw");
      else if (S.open) add(box, "p", "장이 끝나기 전 값이라 마감 때 달라질 수 있습니다.", "cddw");
      if (span && Z.days < span) add(box, "p", "시세가 짧아 " + Z.days + "거래일만 썼습니다.", "cddw");
      const wrap = add(box, "div", null, "mvb"), top = Math.max(...Z.bins.map(x => x.n), 1), f = v => String(+v.toFixed(1));
      Z.bins.forEach(x => { const r = add(wrap, "div", null, "mvr" + (x.me ? " me" : "")); add(r, "span", x.hi == null ? f(x.lo) + "%↑" : f(x.lo) + "~" + f(x.hi) + "%", "num"); const t = add(r, "div", null, "mvt"); t.setAttribute("aria-hidden", "true"); add(t, "i").style.width = (x.n / top * 100).toFixed(1) + "%"; add(r, "span", x.n + "일", "num"); });
    }
    add(box, "small", (Z.short ? "" : "막대 = 하루 등락률 크기(오름·내림 구분 없음)별 날 수, 파란 막대 = " + what + " 움직임이 든 칸. ") + (S.now ? what + " 값 = " + hm(S.at) + " 한국시간 " + (S.live ? "실시간 참고 호가" : "15분 늦은 체결가") + "(" + (S.whole ? "전일" : "정규장") + " 종가 대비). " : "받아 둔 지금 가격이 없어 저장된 마지막 거래일로 셉니다. ")
      + (Z.from ? "견준 날 " + Z.from + " ~ " + Z.to + ", 저장된 확정 일봉 종가(분할 조정, 배당 미반영). " : "") + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수·매도 추천이 아닙니다.");
  }
  window.paintChartMv = paint;
  // app.js 의 render() 가 부르는 paintChartMon(updown.js 가 감싼 것) 뒤에 이어서 그린다
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
  // 지금 가격이 새로 오면(1분마다) 차트 탭을 보는 동안 이 칸만 다시 그린다
  setInterval(() => { try { if (!document.hidden && typeof currentTab !== "undefined" && currentTab === "chart" && state.sym && books[state.sym] && keyOf(state.sym) !== key) paint(); } catch (e) {} }, 3000);
})();
