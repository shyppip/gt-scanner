// rptetf.js — 보고서 탭 "테마 순위" 줄마다 그 테마 ETF 의 브리핑 뒤 움직임 (2026-12-28 12:31 개발 작업, 12:10 메모의 다음 후보).
// 까닭: 테마 줄에는 브리핑에 적힌 점수 · 판정 · "ETF SMH" 같은 글만 있고, 그 ETF 가 브리핑 뒤 얼마나 움직였는지는 이 화면 어디에도 없었다
//   (테마 ETF SMH · ITB · IGV · XLE 는 관심종목 · 저장 종목이 아니라 watchnow.js 의 지금 가격에도 들어 있지 않다).
// 하는 일: "테마 ETF 움직임 받기" 단추를 누를 때만 Stock Relay 를 한 번 부른다 — /v2/stocks/bars(일봉, sip, 분할 반영, 20분 전까지)로
//   테마 ETF 들 + QQQ 를 한 번에. 줄마다 "SMH 12/17 종가 $X → 12/24 종가 $Y ±Z% · 기준일 뒤 N거래일 · 같은 구간 QQQ ±W% · 차이 ±V%p".
//   자동으로 부르지 않는다(누를 때만, 10초 안 다시 누름은 막음). 받은 값은 이 화면을 연 동안 기억하고,
//   15:10 개발 작업부터 이 기기(localStorage "rte-saved")에도 남겨 72시간 안 · 같은 브리핑 기준일이면 다시 열어도 보인다(새로 부르지 않음).
// 기준일 = 브리핑 종목 기준가 날짜(report.json stocks 의 baseline_time 에서 가장 많이 나온 날짜). 브리핑에는 ETF 기준가가 없으므로
//   기준일 종가를 받은 일봉에서 찾는다(그날 일봉이 없으면 셈하지 않음).
// report.js · rptmove.js · rptnow.js 는 고치지 않는다: #reportBody 가 다시 그려질 때(MutationObserver) li.rtheme 마다 .rteline 을 붙인다. 글은 모두 textContent.
// 12:50 개발 작업: 기준일 뒤 거래일이 2일 이상이면 줄 아래에 "그 사이 종가 최고 · 최저"(rptmove.js 의 rpmsub 와 같은 규칙 — 기준일 뒤 종가 가운데)와
//   마지막 종가가 그 최고보다 얼마나 아래인지 한 줄(.rtesub). 계산은 rteRange.
// 13:10 개발 작업: 그 아래에 같은 구간 QQQ 종가 최고와 같은 마지막 날 QQQ 종가가 그 최고보다 얼마나 아래인지 한 줄(.rtesub 둘째 줄). 계산은 rteBenchHi.
// 13:31 개발 작업: 받은 뒤 단추 줄에 "글로 복사" — 테마마다 위 파란 줄과 같은 값을 글로 묶어 복사(블로그 · 메모에 붙여 넣기용). 글은 rteText, 새로 부르는 일 없음.
// 14:10 개발 작업: window.RTE · window.rteGot() 만 더함 — rptcopy.js "보고서 글 한 번에 복사"가 받은 일봉으로 rteText 를 부름.
// 15:31 개발 작업: rteGot() 이 아직 받은 값이 없으면 저장해 둔 값을 먼저 되살림(보고서 탭을 안 열어도 차트 탭 glance.js 가 읽게).
// 2027-01-02 04:51 개발 작업: "글로 복사" 옆 "앱으로 보내기"(휴대폰 공유 창) — 같은 글(rteText)을 navigator.share 로. 닫으면 취소 알림, 막히면 같은 글을 대신 복사(rteShareTitle · rteShareOutcome).
// 단순 종가 등락률(배당 미포함)이며 지나간 움직임일 뿐 앞으로의 움직임이나 매수 · 매도 판단을 뜻하지 않는다.
(function () {
  // ── 계산부(화면 없이 node 로 시험 가능) ──
  // 테마 detail 글에서 ETF 티커: "… / ETF SMH" → "SMH"
  function rteEtfOf(detail) { const m = /\bETF\s+([A-Z]{2,5})\b/.exec(String(detail || "")); return m ? m[1] : null; }
  // 종목 기준가 시각들에서 가장 많이 나온 날짜(같으면 먼저 나온 것)
  function rteBaseDay(stocks) {
    const n = {}, order = [];
    (stocks || []).forEach(s => { const m = /(\d{4}-\d{2}-\d{2})/.exec(String(s && s.baseline_time || "")); if (m) { if (!n[m[1]]) { n[m[1]] = 0; order.push(m[1]); } n[m[1]]++; } });
    let best = null; order.forEach(d => { if (!best || n[d] > n[best]) best = d; });
    return best;
  }
  // bars 응답 body({bars:{SYM:[{t,c}]}}) → {SYM:[{d,c}]}(날짜 오름차순, 종가 > 0 만)
  function rteRows(body) {
    const out = {}, B = body && body.bars && typeof body.bars === "object" ? body.bars : null; if (!B) return null;
    Object.keys(B).forEach(sym => {
      if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym) || !Array.isArray(B[sym])) return;
      const rows = B[sym].map(b => ({ d: String(b && b.t || "").slice(0, 10), c: +(b && b.c) })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.d) && r.c > 0 && isFinite(r.c));
      rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); out[sym] = rows;
    });
    return out;
  }
  // rows 에서 day 종가 → 마지막 종가. {ok:false, why:"rows"|"day"} 또는 {ok:true, base, last, lastDay, n, chg}
  function rteMove(rows, day) {
    if (!Array.isArray(rows) || !rows.length) return { ok: false, why: "rows" };
    const i = rows.findIndex(r => r.d === day); if (i < 0) return { ok: false, why: "day" };
    const L = rows[rows.length - 1];
    return { ok: true, base: rows[i].c, last: L.c, lastDay: L.d, n: rows.length - 1 - i, chg: L.c / rows[i].c - 1 };
  }
  // 기준일 뒤 종가 가운데 최고 · 최저(기준일 뒤 2거래일 이상일 때만) → null 또는 {hi, hiDay, lo, loDay, fromHi(마지막 ÷ 최고 − 1), base}
  function rteRange(rows, day) {
    if (!Array.isArray(rows)) return null;
    const i = rows.findIndex(r => r.d === day); if (i < 0) return null;
    const after = rows.slice(i + 1); if (after.length < 2) return null;
    let hi = after[0], lo = after[0];
    for (const r of after) { if (r.c > hi.c) hi = r; if (r.c < lo.c) lo = r; }
    const L = after[after.length - 1];
    return { hi: hi.c, hiDay: hi.d, lo: lo.c, loDay: lo.d, fromHi: L.c / hi.c - 1, base: rows[i].c };
  }
  // 같은 구간(기준일 뒤 ~ lastDay) 견줄 종목(QQQ) 종가 최고와, lastDay 종가가 그 최고보다 얼마나 아래인지 (13:10 개발 작업)
  //   → null(기준일 · lastDay 종가가 없거나 그 사이 거래일 2일 미만) 또는 {hi, hiDay, fromHi}
  function rteBenchHi(rows, day, lastDay) {
    if (!Array.isArray(rows)) return null;
    const i = rows.findIndex(r => r.d === day), j = rows.findIndex(r => r.d === lastDay);
    if (i < 0 || j < 0 || j - i < 2) return null;
    let hi = rows[i + 1];
    for (let k = i + 1; k <= j; k++) if (rows[k].c > hi.c) hi = rows[k];
    return { hi: hi.c, hiDay: hi.d, fromHi: rows[j].c / hi.c - 1 };
  }
  // 같은 구간 견줄 종목(QQQ) 등락 → 비율 | null(기준일 · 마지막 날 종가 중 하나라도 없으면)
  function rteBench(rows, day, lastDay) {
    if (!Array.isArray(rows)) return null;
    const a = rows.find(r => r.d === day), b = rows.find(r => r.d === lastDay);
    return a && b ? b.c / a.c - 1 : null;
  }
  // 18:50 개발 작업: 기준일 뒤 일봉이 하나도 없음(n === 0) → true. 이때 "0.0% · 기준일 뒤 0거래일"은 "안 움직였다"로 읽히므로 등락을 셈하지 않고 "—"로 보인다.
  function rteNone(M) { return !!(M && M.ok && M.n === 0); }
  function rtePct(v) { return (Math.abs(v) < 0.00005 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1)) + "%"; }
  function rtePp(v) { return (Math.abs(v) < 0.0005 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1)) + "%p"; }
  // 부를 경로: 기준일부터 now 20분 전까지(무료 sip 는 최근 15분을 주지 않음)
  function rteAsk(syms, day, now) {
    const end = new Date(now - 20 * 60000).toISOString().slice(0, 19) + "Z";
    return "/v2/stocks/bars?symbols=" + syms.map(encodeURIComponent).join(",") + "&timeframe=1Day&adjustment=split&feed=sip&limit=1000&sort=asc&start=" + day + "&end=" + end;
  }
  // 받은 일봉으로 테마 ETF 움직임 글(13:31 개발 작업). d = report.json, rows = rteRows 결과, day = 기준일, at = 받은 때(ms) → 글 | ""
  //   글의 값은 화면 파란 줄(lineFor)과 같은 계산(rteMove · rteBench · rteRange · rteBenchHi)으로 만든다.
  function rteText(d, rows, day, at) {
    if (!d || !Array.isArray(d.themes) || !rows || !day) return "";
    const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const md = x => +x.slice(5, 7) + "/" + +x.slice(8, 10);
    const k = new Date(at + 9 * 3600000), p2 = n => String(n).padStart(2, "0");
    const when = k.getUTCFullYear() + "-" + p2(k.getUTCMonth() + 1) + "-" + p2(k.getUTCDate()) + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes());
    const B = "QQQ", out = [];
    out.push("[테마 ETF 브리핑 뒤 움직임] 브리핑 기준일 " + day + (d.date_kst ? " · 브리핑 " + String(d.date_kst) : ""));
    out.push("받은 때 " + when + " 한국시간 · Stock Relay 일봉(분할 반영, 20분 넘게 늦은 값, 장중이면 마지막 봉은 덜 끝난 봉)");
    let n = 0;
    d.themes.forEach((t, i) => {
      const sym = rteEtfOf(t && t.detail); if (!sym) return;
      const head = (t.rank != null ? t.rank : i + 1) + ". " + String(t.name || "(이름 없음)") + " — " + sym + " ";
      const M = rteMove(rows[sym], day);
      if (!M.ok) { out.push(head + (M.why === "rows" ? "받은 일봉에 이 ETF 가 없음" : "기준일(" + md(day) + ") 일봉이 없어 셈하지 않음")); return; }
      n++;
      if (rteNone(M)) { out.push(head + md(day) + " 종가 " + usd(M.base) + " · 기준일 뒤 일봉 아직 없음(등락 셈하지 않음)"); return; }
      let L = head + md(day) + " 종가 " + usd(M.base) + " → " + md(M.lastDay) + " 종가 " + usd(M.last) + " " + rtePct(M.chg) + " · 기준일 뒤 " + M.n + "거래일";
      if (sym !== B && M.n > 0) { const q = rteBench(rows[B], day, M.lastDay); L += q == null ? " · 같은 구간 " + B + " 값 없음" : " · 같은 구간 " + B + " " + rtePct(q) + " · 차이 " + rtePp(M.chg - q); }
      if (Math.abs(M.chg) >= 0.5) L += " · 50% 넘게 움직임(값 확인 필요)";
      out.push(L);
      const H = rteRange(rows[sym], day);
      if (H) out.push("   그 사이 종가 최고 " + usd(H.hi) + "(" + md(H.hiDay) + ", 기준일 대비 " + rtePct(H.hi / H.base - 1) + ") · 최저 " + usd(H.lo) + "(" + md(H.loDay) + ", " + rtePct(H.lo / H.base - 1) + ") · 마지막 종가는 최고보다 " + (H.fromHi > -0.00005 ? "아래 아님(마지막 날이 최고)" : rtePct(H.fromHi)));
      if (H && sym !== B) { const Q = rteBenchHi(rows[B], day, M.lastDay); if (Q) out.push("   같은 때 " + B + " 종가 최고 " + usd(Q.hi) + "(" + md(Q.hiDay) + ") · " + md(M.lastDay) + " 종가는 그 최고보다 " + (Q.fromHi > -0.00005 ? "아래 아님(마지막 날이 최고)" : rtePct(Q.fromHi))); }
    });
    if (!n) return "";
    out.push("단순 종가 등락률(배당 미포함)이며 지난 움직임일 뿐 앞으로의 움직임을 뜻하지 않습니다.");
    out.push("본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
    return out.join("\n");
  }
  // 15:10 개발 작업: 받은 일봉을 이 기기(localStorage "rte-saved")에 남겨, 화면을 새로 열어도 다시 부르지 않고 보이게.
  //   rtePack(rows, day, at) → 저장할 글 | "" , rteUnpack(글, day, now) → {rows, at} | null
  //   되살리는 조건: 형식 v1 · 브리핑 기준일이 지금과 같음 · 받은 때가 미래가 아니고 RTE_KEEP_H(72시간) 안 · 일봉을 rteRows 와 같은 규칙으로 다시 거름.
  const RTE_KEEP_H = 72;
  function rtePack(rows, day, at) {
    if (!rows || typeof rows !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(String(day || "")) || !(at > 0)) return "";
    const bars = {};
    Object.keys(rows).forEach(s => { if (Array.isArray(rows[s])) bars[s] = rows[s].map(r => ({ t: r.d, c: r.c })); });
    const t = JSON.stringify({ v: 1, day, at, bars });
    return t.length > 200000 ? "" : t;
  }
  function rteUnpack(txt, day, now) {
    let o; try { o = JSON.parse(String(txt || "")); } catch (e) { return null; }
    if (!o || o.v !== 1 || o.day !== day || !(o.at > 0) || o.at > now + 60000 || now - o.at > RTE_KEEP_H * 3600000) return null;
    const rows = rteRows({ bars: o.bars }); if (!rows || !Object.keys(rows).length) return null;
    return { rows, at: o.at };
  }
  // 실패 줄 나누기(2026-12-29 00:50 개발 작업, 로드맵 J · 후보 12): st = {busy, rows(받은 값 있음), msg(실패 까닭 원문)} →
  //   {why: 실패 까닭 원문(""이면 실패 줄 감춤), pre: 실패 줄 머리}. 실패 줄은 rptnow.js 와 같은 짧은 안내 + "까닭 보기"(topbar.js tpbPut)로 그린다.
  //   받은 값이 없으면 "테마 ETF 일봉: ", 받은 값이 있는데 마지막 시도만 실패면 "마지막 시도는 실패 · ". 받는 중에는 감춤.
  function rteSayOf(st) {
    const o = st || {}, w = String(o.msg || "").trim();
    if (o.busy || !w) return { why: "", pre: "" };
    return { why: w, pre: o.rows ? "마지막 시도는 실패 · " : "테마 ETF 일봉: " };
  }
  // (2027-01-02 04:51 개발 작업) "앱으로 보내기" 공유 창 제목 — "테마 ETF 브리핑 뒤 움직임 · 기준일 2026-12-17 · ETF 4개"
  //   day 가 YYYY-MM-DD 가 아니면 기준일 칸 빠짐, n 은 소수점 아래 버림 · 0 · 숫자 아님이면 개수 칸 빠짐. 세기만 함(새 판단 없음)
  function rteShareTitle(day, n) {
    const parts = ["테마 ETF 브리핑 뒤 움직임"], d = String(day == null ? "" : day).trim(), k = Math.floor(+n);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) parts.push("기준일 " + d);
    if (isFinite(k) && k > 0) parts.push("ETF " + k + "개");
    return parts.join(" · ");
  }
  // 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". rptcopy.js rpbShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
  function rteShareOutcome(err) {
    if (err == null) return "ok";
    const n = typeof err === "string" ? err : err && err.name;
    return n === "AbortError" ? "cancel" : "copy";
  }
  const RTE = { rteShareTitle, rteShareOutcome, rteEtfOf, rteBaseDay, rteRows, rteMove, rteNone, rteRange, rteBenchHi, rteBench, rtePct, rtePp, rteAsk, rteText, rtePack, rteUnpack, rteSayOf, RTE_KEEP_H };
  if (typeof module !== "undefined" && module.exports) module.exports = RTE;
  if (typeof document === "undefined") return;

  // ── 화면 ──
  const SERVER = "Stock Relay", BENCH = "QQQ";
  const S = { rows: null, at: 0, tryAt: 0, busy: false, msg: "", day: null, saved: false, restored: null };
  const RTE_KEY = "rte-saved"; // 15:10 개발 작업: 받은 테마 ETF 일봉을 이 기기에 남김
  window.RTE = RTE; window.rteGot = () => { // 14:10 개발 작업: rptcopy.js 가 받은 값을 읽음
    // 15:31 개발 작업: 보고서 탭을 아직 안 열었어도(차트 탭 "한눈에 보기") 이 기기에 저장해 둔 값을 되살려 줌
    if (!S.rows) try { const d = data(); if (d && !S.day) S.day = rteBaseDay(d.stocks); restore(); } catch (e) {}
    return S.rows && S.day ? { rows: S.rows, day: S.day, at: S.at } : null; };
  const css = document.createElement("style");
  css.textContent = ".rtebar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:2px 0 4px}.rtebar button{min-height:40px}"
    + ".rtemsg{margin:0;font-size:12.5px;color:var(--soft);flex:1 1 180px;min-width:0;overflow-wrap:anywhere}.rtemsg[hidden],.rtewhy[hidden]{display:none!important}"
    + ".rtewhy{flex:1 1 100%;min-width:0;font-size:12.5px;color:var(--soft)}"
    + ".rteline{margin-top:6px;font-size:12.5px;color:var(--soft);overflow-wrap:anywhere;font-variant-numeric:tabular-nums;border-left:3px solid var(--ma20);padding-left:7px}"
    + ".rteline b{font-weight:600;color:var(--ink)}.rteline b.up{color:var(--up)}.rteline b.dn{color:var(--down)}.rteline b.rtenone{color:var(--soft)}.rteline .rtewarn{color:var(--warn,#e0a83a)}"
    + ".rtesub{display:block;margin-top:2px;font-size:12px;color:var(--soft)}"
    + ".rtecopy{display:flex;flex-direction:column;gap:4px;flex:1 1 100%;min-width:0}.rtecopy textarea{width:100%;box-sizing:border-box;min-height:120px;font-size:12px;white-space:pre-wrap}"
    + ".rtecopy .rtesay{margin:0;font-size:12px;color:var(--soft)}.rtebar button[hidden]{display:none!important}";
  document.head.appendChild(css);
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hm = at => { const k = new Date(at + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const data = () => (typeof R !== "undefined" && R && R.data ? R.data : null);
  const etfs = d => [...new Set((d.themes || []).map(t => rteEtfOf(t && t.detail)).filter(Boolean))].slice(0, 12);

  function lineFor(li, t) {
    let x = li.querySelector(":scope > .rteline"); if (x) x.remove();
    const sym = rteEtfOf(t && t.detail); if (!sym || !S.rows) return;
    x = mk("div", "rteline");
    const M = rteMove(S.rows[sym], S.day);
    if (!M.ok) {
      x.textContent = sym + ": " + (M.why === "rows" ? "이번에 받은 일봉에 이 ETF 가 없습니다." : "브리핑 기준일(" + md(S.day) + ") 일봉이 없어 셈하지 않았습니다.");
      li.appendChild(x); return;
    }
    x.appendChild(mk("b", "", sym));
    if (rteNone(M)) { // 18:50 개발 작업: 기준일 뒤 일봉 없음 → "0.0%" 대신 "—"
      x.appendChild(document.createTextNode(" "));
      x.appendChild(mk("b", "rtenone", "\u2014"));
      x.appendChild(document.createTextNode(" · " + usd(M.base) + "(" + md(S.day) + " 기준일 종가) · 그 뒤 일봉 아직 없음 — 다음 거래일이 끝난 뒤 다시 받으면 셈합니다"));
      li.appendChild(x); return;
    }
    x.appendChild(document.createTextNode(" " + md(S.day) + " 종가 " + usd(M.base) + " → " + md(M.lastDay) + " 종가 " + usd(M.last) + " "));
    x.appendChild(mk("b", M.chg > 0.00005 ? "up" : M.chg < -0.00005 ? "dn" : "", rtePct(M.chg)));
    x.appendChild(document.createTextNode(" · 기준일 뒤 " + M.n + "거래일"));
    if (sym !== BENCH && M.n > 0) {
      const q = rteBench(S.rows[BENCH], S.day, M.lastDay);
      x.appendChild(document.createTextNode(q == null ? " · 같은 구간 " + BENCH + " 값 없음" : " · 같은 구간 " + BENCH + " " + rtePct(q) + " · 차이 " + rtePp(M.chg - q)));
    }
    if (Math.abs(M.chg) >= 0.5) x.appendChild(mk("span", "rtewarn", " · 50% 넘게 움직임 — 값을 다시 확인하세요"));
    const H = rteRange(S.rows[sym], S.day);
    if (H) x.appendChild(mk("span", "rtesub", "그 사이 종가 최고 " + usd(H.hi) + "(" + md(H.hiDay) + ", 기준일 종가 대비 " + rtePct(H.hi / H.base - 1) + ") · 최저 " + usd(H.lo) + "(" + md(H.loDay) + ", " + rtePct(H.lo / H.base - 1) + ") · 마지막 종가는 그 최고보다 " + (H.fromHi > -0.00005 ? "아래가 아님(마지막 날이 최고)" : rtePct(H.fromHi))));
    if (H && sym !== BENCH) {
      const Q = rteBenchHi(S.rows[BENCH], S.day, M.lastDay);
      x.appendChild(mk("span", "rtesub", Q ? "같은 때 " + BENCH + " 종가 최고 " + usd(Q.hi) + "(" + md(Q.hiDay) + ") · " + md(M.lastDay) + " 종가는 그 최고보다 " + (Q.fromHi > -0.00005 ? "아래가 아님(마지막 날이 최고)" : rtePct(Q.fromHi)) + " — 두 값을 견주면 " + sym + " 가 시장보다 더 밀렸는지 덜 밀렸는지 보입니다"
        : "같은 때 " + BENCH + " 최고 대비는 " + BENCH + " 일봉이 모자라 셈하지 않았습니다."));
    }
    li.appendChild(x);
  }

  function say(bar, d) {
    const btn = bar.querySelector("button"), msg = bar.querySelector(".rtemsg"), list = etfs(d);
    // 00:50 개발 작업: 실패 줄(.rtewhy)을 따로 둔다 — 예전 막대에는 없을 수 있어 여기서 붙인다(글로 복사 칸 앞)
    let why = bar.querySelector(":scope > .rtewhy");
    if (!why) { why = mk("div", "rtewhy"); const cw = bar.querySelector(":scope > .rtecopy"); if (cw) cw.before(why); else bar.appendChild(why); }
    const hideWhy = () => { why.hidden = true; if (why.tpbF) why.tpbF.key = null; why.classList.remove("uierr"); };
    btn.disabled = S.busy;
    if (!S.day) { btn.hidden = true; msg.hidden = false; msg.textContent = "브리핑 종목 기준가 날짜를 읽지 못해 테마 ETF 움직임을 셈하지 않습니다."; hideWhy(); return; }
    btn.hidden = false;
    const W = rteSayOf({ busy: S.busy, rows: !!S.rows, msg: S.msg }), fold = W.why && typeof tpbPut === "function";
    msg.textContent = S.busy ? "테마 ETF 일봉을 받는 중…"
      : S.rows ? (S.saved ? "이 기기에 저장해 둔 값(" + ago(S.at) + " 전에 받음) · " : "") + "아래 파란 줄 = 브리핑 기준일(" + md(S.day) + ") 종가 → 받은 마지막 일봉 종가(" + hm(S.at) + " 한국시간에 받음 · Stock Relay · 분할 반영 · 20분 넘게 늦은 값, 장중이면 마지막 봉은 덜 끝난 봉)."
        + (S.saved ? " 저장해 둔 값은 " + RTE_KEEP_H + "시간 지나거나 브리핑 기준일이 바뀌면 버립니다 — 새 값은 단추를 다시 누르면 받습니다." : "")
        + (S.msg && !fold ? " 마지막 시도는 실패: " + S.msg : "")
      : S.msg ? (fold ? "" : "테마 ETF 일봉을 받지 못했습니다: " + S.msg)
      : "\"테마 ETF 움직임 받기\"를 누르면 " + list.join(" · ") + " 가 브리핑 기준일(" + md(S.day) + ") 뒤 얼마나 움직였는지 줄마다 더합니다(Stock Relay 한 번 부름).";
    msg.hidden = !msg.textContent;
    // 다른 칸과 같은 "테마 ETF 일봉: 〈짧은 까닭〉 · 〈할 일〉" + "까닭 보기"(다시 받기는 옆 "테마 ETF 움직임 받기" 단추). tpbPut 이 없으면 예전 글 그대로(위 msg)
    if (fold) { why.hidden = false; tpbPut(why, W.why, "", W.pre); } else hideWhy();
  }

  // 15:10 개발 작업: 저장해 둔 값 되살리기(브리핑 기준일마다 한 번만 시도) · 받은 뒤 저장. 저장이 막혀도 화면은 그대로.
  function ago(at) { const h = (Date.now() - at) / 3600000; return h < 1 ? Math.max(1, Math.round(h * 60)) + "분" : (h < 10 ? h.toFixed(1) : Math.round(h)) + "시간"; }
  function restore() {
    if (S.rows || !S.day || S.restored === S.day) return;
    S.restored = S.day;
    let t = null; try { t = localStorage.getItem(RTE_KEY); } catch (e) { return; }
    const g = rteUnpack(t, S.day, Date.now());
    if (g) { S.rows = g.rows; S.at = g.at; S.saved = true; }
  }
  function keep() {
    const t = rtePack(S.rows, S.day, S.at); if (!t) return;
    try { localStorage.setItem(RTE_KEY, t); } catch (e) { /* 저장만 못 함 — 이 화면을 연 동안은 그대로 보임 */ }
  }

  function paint() {
    const host = document.getElementById("reportBody"), d = data();
    if (!host || !d || !Array.isArray(d.themes)) return;
    const items = host.querySelectorAll("li.rtheme"); if (!items.length) return;
    try {
      S.day = rteBaseDay(d.stocks);
      restore();
      if (!etfs(d).length) return;
      const ol = items[0].parentNode;
      let bar = host.querySelector(".rtebar");
      if (!bar) {
        bar = mk("div", "rtebar");
        const b = mk("button", "wbtn", "테마 ETF 움직임 받기"); b.type = "button"; b.dataset.rte = "load";
        const c = mk("button", "wbtn", "글로 복사"); c.type = "button"; c.dataset.rte = "copy"; c.hidden = true;
        c.title = "아래 테마 ETF 움직임을 글로 묶어 복사합니다(블로그 · 메모에 붙여 넣기)";
        const sh = mk("button", "wbtn", "앱으로 보내기"); sh.type = "button"; sh.dataset.rte = "share"; sh.hidden = true;
        sh.title = "아래 테마 ETF 움직임 글을 휴대폰 공유 창으로 메모 · 메신저 앱에 바로 보냅니다";
        const cw = mk("div", "rtecopy"); cw.hidden = true;
        const ta = mk("textarea"); ta.readOnly = true; ta.rows = 8; ta.setAttribute("aria-label", "테마 ETF 움직임 글");
        cw.appendChild(ta); cw.appendChild(mk("p", "rtesay"));
        bar.appendChild(b); bar.appendChild(c); bar.appendChild(sh); bar.appendChild(mk("p", "rtemsg")); bar.appendChild(cw);
        ol.before(bar);
      }
      const cb = bar.querySelector('button[data-rte="copy"]'); if (cb) cb.hidden = !S.rows;
      const sb = bar.querySelector('button[data-rte="share"]'); if (sb) sb.hidden = !S.rows || typeof navigator === "undefined" || typeof navigator.share !== "function";
      say(bar, d);
      const themes = d.themes || [];
      items.forEach((li, i) => { if (themes[i]) lineFor(li, themes[i]); });
    } catch (e) { /* 이 줄이 실패해도 테마 순위는 그대로 둔다 */ }
  }

  async function load() {
    const d = data(); if (S.busy || !d || !S.day || Date.now() - S.tryAt < 10000) return;
    const list = etfs(d); if (!list.length) return;
    S.busy = true; S.tryAt = Date.now(); paint();
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { S.msg = typeof connNone === "function" ? connNone(SERVER, "테마 ETF 일봉을 받습니다") : "Claude 앱에서 이 화면을 열면 테마 ETF 일봉을 받습니다."; return; }
      const syms = list.includes(BENCH) ? list : list.concat(BENCH);
      const r = await mcp.callTool(SERVER, "alpaca_probe", { symbol: rteAsk(syms, S.day, Date.now()) });
      const g = typeof connRelay === "function" ? connRelay(r, "bars") : null;
      const rows = g && g.ok ? rteRows(g.body) : null;
      if (!rows) { S.msg = typeof connRelayWhy === "function" ? connRelayWhy(SERVER, g, { what: "테마 ETF 일봉", again: "단추를 다시 누르면" }) : "테마 ETF 일봉을 받았지만 읽지 못했습니다."; return; }
      S.rows = rows; S.at = Date.now(); S.msg = ""; S.saved = false; keep(); const ow = document.querySelector("#reportBody .rtecopy"); if (ow) ow.hidden = true;
    } catch (e) {
      S.msg = typeof connWhy === "function" ? connWhy(SERVER, e, { again: "단추를 다시 누르면" }) : "받지 못했습니다(" + (e && e.code ? String(e.code) : "코드 없음") + ").";
    } finally { S.busy = false; paint(); }
  }

  // 클립보드 → 막히면 글상자 선택 후 execCommand. 복사 · 보내기(대신 복사)가 같이 씀
  async function copyRaw(ta, t) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  }
  async function copyText(bar) {
    const d = data(), cw = bar && bar.querySelector(".rtecopy"); if (!cw || !S.rows) return;
    const ta = cw.querySelector("textarea"), say = cw.querySelector(".rtesay"), t = rteText(d, S.rows, S.day, S.at);
    cw.hidden = false; ta.value = t; ta.scrollTop = 0;
    if (!t) { say.textContent = "글로 만들 테마 ETF 값이 없습니다."; return; }
    const ok = await copyRaw(ta, t);
    say.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
  }
  // 앱으로 보내기: 복사와 같은 글을 글상자에도 보여 주고 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  async function shareText(bar) {
    const d = data(), cw = bar && bar.querySelector(".rtecopy"); if (!cw || !S.rows) return;
    const ta = cw.querySelector("textarea"), say = cw.querySelector(".rtesay"), t = rteText(d, S.rows, S.day, S.at);
    cw.hidden = false; ta.value = t; ta.scrollTop = 0;
    if (!t) { say.textContent = "보낼 테마 ETF 값이 없습니다."; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: rteShareTitle(S.day, d ? etfs(d).length : 0), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = rteShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; return; }
    const ok = await copyRaw(ta, t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('button[data-rte]'); if (!b) return;
    if (b.dataset.rte === "load") load(); else if (b.dataset.rte === "copy") copyText(b.closest(".rtebar")); else if (b.dataset.rte === "share") shareText(b.closest(".rtebar"));
  });
  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(() => setTimeout(paint, 0)).observe(host, { childList: true });
  if (typeof onShow !== "undefined") { const prev = onShow.report; onShow.report = function () { if (typeof prev === "function") prev(); setTimeout(paint, 0); }; }
})();
