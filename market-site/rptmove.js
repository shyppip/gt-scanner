// rptmove.js — 보고서 탭 "브리핑 뒤 움직임" 칸 (2026-12-27 개발 작업).
// 내 브리핑(data/report.json)의 종목 후보마다 "브리핑 기준가 → 이 화면에 저장된 마지막 종가" 단순 등락률, 거래일 수,
// 그 사이 종가 최고 · 최저, 같은 날짜 구간의 QQQ 등락률을 보인다. 브리핑이 며칠 전 것인지도 한 줄로 알린다.
// report.js 는 고치지 않는다: #reportBody 가 다시 그려질 때(MutationObserver) 브리핑 배너 바로 아래에 칸 하나를 끼운다.
// 2026-12-27 14:51 개발 작업: 종목 줄 머리(티커 · 회사 이름 · 등락률 · "차트 ›")를 눌러 그 종목 차트를 엶(저장 일봉이 있을 때만).
// 2026-12-27 15:10 개발 작업(로드맵 W): 넓은 화면(820px 이상, 본문 폭 1280px)에서는 종목 줄을 두 칸으로 나란히 놓음 — 한 줄이 1,218px 로 늘어나
//   티커(왼쪽 끝)와 등락률(오른쪽 끝)이 1,100px 넘게 떨어져 읽기 어려웠다. 순서는 왼쪽→오른쪽, 위→아래(브리핑 순서 그대로). 휴대폰(820px 미만)은 그대로 한 줄씩.
// 2026-12-28 13:50 개발 작업: 칸 아래 "글로 복사" — 종목마다 위 줄과 같은 값(브리핑 기준가 → 저장 종가 · 그 사이 최고 · 최저 · 같은 구간 QQQ)과
//   관심종목 탭에서 받은 지금 가격이 있으면 그 값으로 본 등락까지 글로 묶어 복사(블로그 · 메모용). 글은 rpmText, 새로 부르는 일 없음.
// 2026-12-28 18:31 개발 작업: 기준일 뒤 저장 종가가 아직 없는 종목(0거래일)은 "0.0%" 대신 "—"와 한 줄("$66.09(12/17 브리핑 기준가) · 그 뒤 저장 종가 아직 없음").
//   전에는 저장 일봉이 기준일에서 멈춰 있으면 다섯 종목 모두 "0.0% · 기준일 뒤 0거래일"로 보여 "안 움직였다"로 읽혔다(실은 셀 값이 없음).
//   글로 복사(rpmText)도 같은 뜻으로 — 판정은 rpmNone(M).
// 2027-01-02 05:11 개발 작업: "글로 복사" 옆 "앱으로 보내기"(휴대폰 공유 창) — 같은 글(rpmText)을 navigator.share 로. 닫으면 취소 알림, 막히면 같은 글을 대신 복사(rpmShareTitle · rpmShareOutcome).
// 과거 기록을 셈한 것일 뿐 새 점수 · 순위 · 앞으로의 움직임이 아니다. 줄 순서는 브리핑에 적힌 순서 그대로.
(function () {
  // ── 계산부(화면 없이 node 로 시험 가능) ──
  // "regular_close 2026-12-17 16:00 ET (…)" → "2026-12-17"
  function rpmBaseDay(t) { const m = /(\d{4}-\d{2}-\d{2})/.exec(String(t || "")); return m ? m[1] : null; }
  // 두 날짜(YYYY-MM-DD) 사이 달력 일수 b − a
  function rpmDaysBetween(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
  // rows: [{d, c}] 오래된 것부터. base: 브리핑 기준가, day: 기준일. 반환:
  //  {ok:false, why:"rows"|"base"|"day"|"early"} 또는
  //  {ok:true, day, last, lastDay, chg(비율), n(기준일 뒤 거래일 수), same(기준일 저장 종가|null), gap(브리핑 기준가 대 같은 날 저장 종가 차이 비율|null),
  //   hi, hiDay, lo, loDay (n ≥ 2 일 때만, 기준일 뒤 종가 가운데)}
  function rpmMove(rows, base, day) {
    if (!Array.isArray(rows) || !rows.length) return { ok: false, why: "rows" };
    if (!(typeof base === "number" && base > 0)) return { ok: false, why: "base" };
    if (!day) return { ok: false, why: "day" };
    if (rows[0].d > day) return { ok: false, why: "early" };   // 저장 일봉이 기준일보다 늦게 시작
    const last = rows[rows.length - 1];
    let same = null; const after = [];
    for (const r of rows) { if (r.d === day) same = r.c; else if (r.d > day && typeof r.c === "number") after.push(r); }
    const out = { ok: true, day, last: last.c, lastDay: last.d, chg: last.c / base - 1, n: after.length, same, gap: same != null ? same / base - 1 : null };
    if (after.length >= 2) {
      let hi = after[0], lo = after[0];
      for (const r of after) { if (r.c > hi.c) hi = r; if (r.c < lo.c) lo = r; }
      out.hi = hi.c; out.hiDay = hi.d; out.lo = lo.c; out.loDay = lo.d;
    }
    return out;
  }
  // 18:31: 기준일 뒤 저장 종가가 하나도 없으면 true — 등락률을 보이지 않는다(마지막 저장 종가가 기준일 것이라 움직임이 아님)
  function rpmNone(M) { return !!(M && M.ok && M.n === 0); }
  // 같은 날짜 구간(day 종가 → end 종가)의 견줄 종목 등락률. 두 날 모두 저장 종가가 있어야 함.
  function rpmBench(rows, day, end) {
    if (!Array.isArray(rows) || !day || !end) return null;
    let a = null, b = null;
    for (const r of rows) { if (r.d === day) a = r.c; if (r.d === end) b = r.c; }
    return a > 0 && b > 0 ? b / a - 1 : null;
  }
  // 칸의 값을 글로(13:50 개발 작업). d = report.json, rowsOf(sym) → 저장 일봉 [{d,c}] | null, today = 한국 날짜(YYYY-MM-DD|null),
  //   liveOf(sym) → 지금 가격 {price, at, live} | null(watchnow.js 값), now = 지금(ms) → 글 | ""(셈한 종목 0개)
  //   위 화면 줄과 같은 계산(rpmMove · rpmBench). 지금 가격은 6시간 안의 값만(rptnow.js · watchnow.js 와 같은 기준), 기준가 대비 단순 비율.
  const RPM_KEEP = 6 * 3600000;
  function rpmText(d, rowsOf, today, liveOf, now) {
    if (!d || !Array.isArray(d.stocks) || typeof rowsOf !== "function") return "";
    const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const md = x => +x.slice(5, 7) + "/" + +x.slice(8, 10);
    const pc = v => (Math.abs(v) < 0.00005 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1)) + "%";
    const kst = at => { const k = new Date(at + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
    const liveAt = sym => { try { const g = typeof liveOf === "function" ? liveOf(sym) : null; return g && g.price > 0 && isFinite(g.price) && g.at > 0 && !(now - g.at > RPM_KEEP) ? g : null; } catch (e) { return null; } };
    const B = "QQQ", bRows = rowsOf(B), out = [];
    const ago = today && /^\d{4}-\d{2}-\d{2}$/.test(String(d.date_kst || "")) ? rpmDaysBetween(d.date_kst, today) : null;
    out.push("[브리핑 뒤 움직임] 브리핑 " + (d.date_kst || "날짜 모름") + (ago != null && ago >= 0 ? " (" + (ago === 0 ? "오늘" : ago + "일 지남") + ")" : ""));
    out.push("브리핑 기준가 → 이 화면에 저장된 마지막 종가(단순 종가 등락률, 배당 미포함)" + (now > 0 ? " · 글 만든 때 " + kst(now) + " 한국시간" : ""));
    let n = 0, anyLive = false;
    d.stocks.forEach((s, i) => {
      const t = s && s.ticker ? String(s.ticker) : "?";
      const head = (i + 1) + ". " + t + (s && s.name ? " " + String(s.name) : "") + " — ";
      const day = rpmBaseDay(s && s.baseline_time), rows = s && s.ticker ? rowsOf(s.ticker) : null;
      const M = rows ? rpmMove(rows, s.baseline_price, day) : { ok: false, why: "rows" };
      if (!M.ok) { out.push(head + (M.why === "rows" ? "저장 일봉 없음(셈하지 않음)" : M.why === "base" ? "브리핑 기준가 없음(셈하지 않음)" : M.why === "day" ? "기준가 날짜 모름(셈하지 않음)" : "저장 일봉이 기준일 뒤에 시작(셈하지 않음)")); return; }
      n++;
      const none = rpmNone(M);   // 18:31: 기준일 뒤 저장 종가 없음 → 등락률을 적지 않음
      let L = head + usd(s.baseline_price) + "(" + md(day) + " 기준가) " + (none ? "· 기준일 뒤 저장 종가 아직 없음(등락 셈하지 않음)" : "→ " + usd(M.last) + "(" + md(M.lastDay) + " 저장 종가) " + pc(M.chg) + " · 기준일 뒤 " + M.n + "거래일");
      if (M.n >= 1 && t !== B) { const q = rpmBench(bRows, day, M.lastDay); L += q == null ? " · 같은 구간 " + B + " 값 없음" : " · 같은 구간 " + B + " " + pc(q); }
      if (!none && Math.abs(M.chg) >= 0.5) L += " · 50% 넘게 움직임(분할 확인 필요)";
      out.push(L);
      if (M.n >= 2) out.push("   그 사이 종가 최고 " + usd(M.hi) + "(" + md(M.hiDay) + ", 기준가 대비 " + pc(M.hi / s.baseline_price - 1) + ") · 최저 " + usd(M.lo) + "(" + md(M.loDay) + ", " + pc(M.lo / s.baseline_price - 1) + ")");
      const g = liveAt(t);
      if (g) {
        anyLive = true;
        const c = g.price / s.baseline_price - 1;
        let N = "   지금 가격 " + usd(g.price) + "(" + kst(g.at) + " 한국시간 · " + (g.live ? "실시간 참고 호가" : "15분 늦은 체결가") + ") → 기준가 대비 " + pc(c);
        if (t !== B) { const qg = liveAt(B), qb = (() => { if (!Array.isArray(bRows)) return null; for (const r of bRows) if (r && r.d === day && r.c > 0) return r.c; return null; })(); N += qg && qb ? " · 같은 때 " + B + "(" + md(day) + " 저장 종가 대비) " + pc(qg.price / qb - 1) : " · " + B + " 은 견줄 값 없음"; }
        if (Math.abs(c) >= 0.5) N += " · 50% 넘게 움직임(분할 확인 필요)";
        out.push(N);
      }
    });
    if (!n) return "";
    if (anyLive) out.push("지금 가격은 관심종목 탭에서 받은 Stock Relay 값(6시간 안의 값만)입니다.");
    out.push("지난 움직임일 뿐 앞으로의 움직임이나 매수 · 매도 판단을 뜻하지 않습니다.");
    out.push("본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.");
    return out.join("\n");
  }
  // (2027-01-02 05:11 개발 작업) "앱으로 보내기" 공유 창 제목 — "브리핑 뒤 움직임 · 브리핑 2026-12-17 · 종목 후보 5개"
  //   day 가 YYYY-MM-DD 가 아니면 브리핑 날짜 칸 빠짐, n 은 소수점 아래 버림 · 0 · 숫자 아님이면 개수 칸 빠짐. 세기만 함(새 판단 없음)
  function rpmShareTitle(day, n) {
    const parts = ["브리핑 뒤 움직임"], d = String(day == null ? "" : day).trim(), k = Math.floor(+n);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) parts.push("브리핑 " + d);
    if (isFinite(k) && k > 0) parts.push("종목 후보 " + k + "개");
    return parts.join(" · ");
  }
  // 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". rptetf.js rteShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
  function rpmShareOutcome(err) {
    if (err == null) return "ok";
    const n = typeof err === "string" ? err : err && err.name;
    return n === "AbortError" ? "cancel" : "copy";
  }
  const RPM = { rpmBaseDay, rpmDaysBetween, rpmMove, rpmNone, rpmBench, rpmText, rpmShareTitle, rpmShareOutcome };
  if (typeof module !== "undefined" && module.exports) module.exports = RPM;
  if (typeof document === "undefined") return;
  window.RPM = RPM;

  // ── 화면 ──
  const BENCH = "QQQ";
  const css = document.createElement("style");
  css.textContent = ".rpm{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}"
    + ".rpm h3{margin:0;font-size:15px;font-weight:600}.rpm .rpmage{margin:0;font-size:13px;color:var(--soft)}.rpm .rpmage b{color:var(--ink);font-weight:600}"
    + ".rpmlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}"
    + ".rpmrow{border-top:1px solid var(--line);padding:9px 0;display:flex;flex-direction:column;gap:3px}"
    + ".rpmtop{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.rpmtop b{font-size:15px;font-weight:600}"
    + ".rpmtop small.rpmname{font-size:12.5px;color:var(--soft);flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    + "button.rpmgo{font:inherit;color:inherit;background:none;border:0;padding:6px 0;margin:-6px 0;width:100%;min-height:44px;text-align:left;cursor:pointer;flex-wrap:nowrap;align-items:center;border-radius:8px}"
    + "button.rpmgo:active{background:var(--line)}button.rpmgo:focus-visible{outline:2px solid var(--ma20);outline-offset:2px}"
    + ".rpmgo-i{font-style:normal;font-size:13px;color:var(--ma20);flex:0 0 auto}"
    + ".rpmchg{margin-left:auto;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}.rpmchg.up{color:var(--up)}.rpmchg.dn{color:var(--down)}.rpmchg.rpmnone{color:var(--soft);font-weight:500}"
    + ".rpmsub{font-size:12.5px;color:var(--soft);overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.rpmwarn{font-size:12.5px;color:var(--warn,#e0a83a)}"
    + ".rpmnote{margin:0;font-size:12px;color:var(--muted)}"
    + ".rpmcp{display:flex;flex-direction:column;gap:6px}.rpmcp button{align-self:flex-start;min-height:40px}"
    + ".rpmacts{display:flex;flex-wrap:wrap;gap:8px}.rpmacts button[hidden]{display:none!important}"
    + ".rpmcpw{display:flex;flex-direction:column;gap:4px;min-width:0}.rpmcpw textarea{width:100%;box-sizing:border-box;min-height:120px;font-size:12px;white-space:pre-wrap}"
    + ".rpmsay{margin:0;font-size:12px;color:var(--soft)}"
    + "@media (min-width:820px){.rpmlist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}}";
  document.head.appendChild(css);

  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pc = v => (Math.abs(v) < 0.00005 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1)) + "%";
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const todayKst = () => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) { return null; } };

  // 종목 줄 머리: 저장 일봉이 있으면 줄 머리 전체가 "차트 열기" 단추(report.js 의 .rgo 클릭 처리 → openChart), 없으면 글자만.
  function rpmTop(s, has) {
    const t = s.ticker || "?";
    const top = mk(has ? "button" : "div", "rpmtop" + (has ? " rgo rpmgo" : ""));
    if (has) { top.type = "button"; top.dataset.sym = t; top.setAttribute("aria-label", t + " 차트 열기"); }
    top.appendChild(mk("b", "", t));
    if (s.name) top.appendChild(mk("small", "rpmname", s.name));
    if (has) top.appendChild(mk("i", "rpmgo-i", "차트 \u203a")).setAttribute("aria-hidden", "true");
    return top;
  }

  function rpmBuild(d) {
    const box = mk("section", "rpm"); box.setAttribute("aria-label", "브리핑 뒤 움직임");
    box.appendChild(mk("h3", "", "브리핑 뒤 움직임"));
    const age = mk("p", "rpmage"), tk = todayKst();
    const ago = tk && /^\d{4}-\d{2}-\d{2}$/.test(String(d.date_kst || "")) ? rpmDaysBetween(d.date_kst, tk) : null;
    age.appendChild(document.createTextNode("이 브리핑은 " + (d.date_kst || "날짜 모름") + " 것"));
    if (ago != null && ago >= 0) { age.appendChild(document.createTextNode(" — 오늘(한국시간 " + md(tk) + ") 기준 ")); age.appendChild(mk("b", "", ago === 0 ? "오늘" : ago + "일 지남")); }
    age.appendChild(document.createTextNode(". 아래는 브리핑 기준가에서 이 화면에 저장된 마지막 종가까지 얼마나 움직였는지입니다."));
    box.appendChild(age);
    const list = mk("ol", "rpmlist"); let anyZero = false, endLo = null, endHi = null;
    const benchRows = books[BENCH] ? books[BENCH].rows : null;
    for (const s of d.stocks || []) {
      const day = rpmBaseDay(s.baseline_time), has = s.ticker && books[s.ticker];
      const li = mk("li", "rpmrow"), top = rpmTop(s, !!has);
      li.appendChild(top);
      const M = has ? rpmMove(books[s.ticker].rows, s.baseline_price, day) : { ok: false, why: "rows" };
      if (!M.ok) {
        li.appendChild(mk("div", "rpmsub", M.why === "rows" ? "이 종목의 일봉이 이 화면에 저장되어 있지 않아 셈하지 않았습니다." : M.why === "base" ? "브리핑에 기준가가 없어 셈하지 않았습니다." : M.why === "day" ? "브리핑 기준가의 날짜를 읽지 못해 셈하지 않았습니다." : "저장 일봉이 브리핑 기준일보다 늦게 시작해 셈하지 않았습니다."));
        list.appendChild(li); continue;
      }
      const none = rpmNone(M);   // 18:31: 기준일 뒤 저장 종가 없음 → "0.0%" 대신 "—"(아직 셀 값이 없음)
      const ch = mk("span", "rpmchg " + (none ? "rpmnone" : M.chg > 0.00005 ? "up" : M.chg < -0.00005 ? "dn" : ""), none ? "\u2014" : pc(M.chg));
      if (none) { ch.title = "기준일 뒤 저장 종가가 아직 없어 셈하지 않음"; ch.setAttribute("aria-label", "등락률 셈하지 않음(기준일 뒤 저장 종가 없음)"); }
      top.insertBefore(ch, top.querySelector(".rpmgo-i"));
      li.appendChild(mk("div", "rpmsub", none ? usd(s.baseline_price) + "(" + md(day) + " 브리핑 기준가) · 그 뒤 저장 종가 아직 없음"
        : usd(s.baseline_price) + "(" + md(day) + " 브리핑 기준가) → " + usd(M.last) + "(" + md(M.lastDay) + " 저장 종가) · 기준일 뒤 " + M.n + "거래일"));
      if (M.n === 0) anyZero = true;
      if (!endLo || M.lastDay < endLo) endLo = M.lastDay;
      if (!endHi || M.lastDay > endHi) endHi = M.lastDay;
      if (M.n >= 2) li.appendChild(mk("div", "rpmsub", "그 사이 종가 최고 " + usd(M.hi) + "(" + md(M.hiDay) + ", 기준가 대비 " + pc(M.hi / s.baseline_price - 1) + ") · 최저 " + usd(M.lo) + "(" + md(M.loDay) + ", " + pc(M.lo / s.baseline_price - 1) + ")"));
      if (M.n >= 1 && s.ticker !== BENCH) {
        const bq = rpmBench(benchRows, day, M.lastDay);
        li.appendChild(mk("div", "rpmsub", bq == null ? "같은 날짜 구간의 " + BENCH + " 저장 종가가 없어 견주지 않았습니다." : "같은 날짜 구간(" + md(day) + " → " + md(M.lastDay) + " 종가) " + BENCH + " " + pc(bq)));
      }
      if (M.gap != null && Math.abs(M.gap) >= 0.01) li.appendChild(mk("div", "rpmwarn", "브리핑 기준가와 이 화면의 같은 날(" + md(day) + ") 종가 " + usd(M.same) + "가 " + pc(M.gap) + " 다릅니다 — 출처 · 시각 차이일 수 있으니 원문을 확인하세요."));
      if (!none && Math.abs(M.chg) >= 0.5) li.appendChild(mk("div", "rpmwarn", "움직임이 50% 넘게 큽니다 — 그 사이 주식 분할 등이 있었는지 확인하세요(이 칸은 분할을 따로 맞추지 않습니다)."));
      list.appendChild(li);
    }
    box.appendChild(list);
    if (anyZero) box.appendChild(mk("p", "rpmnote", "기준일 뒤 저장된 종가가 아직 없는 종목은 등락률 자리에 \"\u2014\"로 나옵니다(0% 가 아니라 아직 셀 값이 없다는 뜻). 화면 위 \"이어 보기\"로 빠진 거래일을 채우면 그 날짜까지 다시 셉니다."));
    const cp = mk("div", "rpmcp"), cb = mk("button", "wbtn", "글로 복사"); cb.type = "button"; cb.dataset.rpm = "copy";
    cb.title = "위 종목 줄의 값을 글로 묶어 복사합니다(블로그 · 메모에 붙여 넣기)";
    const cw = mk("div", "rpmcpw"); cw.hidden = true;
    const ta = mk("textarea"); ta.readOnly = true; ta.rows = 8; ta.setAttribute("aria-label", "브리핑 뒤 움직임 글");
    cw.appendChild(ta); cw.appendChild(mk("p", "rpmsay"));
    const sb = mk("button", "wbtn", "앱으로 보내기"); sb.type = "button"; sb.dataset.rpm = "share";
    sb.title = "같은 글을 휴대폰 공유 창으로 메모 · 메신저 앱에 보냅니다";
    sb.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";
    const acts = mk("div", "rpmacts"); acts.appendChild(cb); acts.appendChild(sb);
    cp.appendChild(acts); cp.appendChild(cw); box.appendChild(cp);
    box.appendChild(mk("p", "rpmnote", "단순 종가 등락률(배당 미포함)입니다. 종목 줄 머리를 누르면 그 종목 차트가 열립니다. 브리핑 기준가는 브리핑에 적힌 값, 종가는 이 화면에 저장된 일별 시세" + (!endLo ? "" : endLo === endHi ? "(마지막 날 " + md(endLo) + ")" : "(종목마다 마지막 날이 다름: " + md(endLo) + " ~ " + md(endHi) + ")") + "입니다. 지나간 기록일 뿐이며 앞으로의 움직임이나 매수 · 매도 판단을 뜻하지 않습니다."));
    return box;
  }

  function rpmPaint() {
    const host = document.getElementById("reportBody");
    if (!host || typeof R === "undefined" || R.state !== "ok" || !R.data) return;
    if (host.querySelector(":scope > .rpm")) return;
    const banner = host.querySelector(":scope > .rbanner");
    if (!banner) return;
    let box;
    try { box = rpmBuild(R.data); } catch (e) { box = mk("section", "rpm"); box.appendChild(mk("h3", "", "브리핑 뒤 움직임")); box.appendChild(mk("p", "rpmnote", "셈하지 못했습니다(" + (e && e.message ? e.message : "알 수 없는 오류") + ").")); }
    banner.after(box);
  }

  // 글상자에 글을 채우고 {ta, say, t} 를 돌려줌(복사 · 보내기가 같은 글을 씀)
  function rpmFill(box) {
    const cw = box && box.querySelector(".rpmcpw"); if (!cw || typeof R === "undefined" || !R.data) return null;
    const ta = cw.querySelector("textarea"), say = cw.querySelector(".rpmsay");
    const getLive = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
    const t = rpmText(R.data, sym => (books[sym] ? books[sym].rows : null), todayKst(), getLive, Date.now());
    cw.hidden = false; ta.value = t; ta.scrollTop = 0;
    return { ta, say, t };
  }
  // 클립보드 → 막히면 글상자 선택 후 execCommand. 복사 · 보내기(대신 복사)가 같이 씀
  async function copyRaw(ta, t) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  }
  async function rpmCopy(box) {
    const f = rpmFill(box); if (!f) return;
    if (!f.t) { f.say.textContent = "글로 만들 종목 값이 없습니다(저장 일봉이 있는 종목이 없음)."; return; }
    const ok = await copyRaw(f.ta, f.t);
    f.say.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
  }
  // 앱으로 보내기: 복사와 같은 글을 글상자에도 보여 주고 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  async function rpmShare(box) {
    const f = rpmFill(box); if (!f) return;
    if (!f.t) { f.say.textContent = "보낼 종목 값이 없습니다(저장 일봉이 있는 종목이 없음)."; return; }
    const d = R.data; let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: rpmShareTitle(d.date_kst, Array.isArray(d.stocks) ? d.stocks.length : 0), text: f.t }); } catch (x) { err = x || new Error("share failed"); }
    const r = rpmShareOutcome(err);
    if (r === "ok") { f.say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; return; }
    if (r === "cancel") { f.say.textContent = "보내기를 취소했습니다."; return; }
    const ok = await copyRaw(f.ta, f.t);
    f.say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('button[data-rpm]'); if (!b || !b.closest(".rpm")) return;
    if (b.dataset.rpm === "copy") rpmCopy(b.closest(".rpm")); else if (b.dataset.rpm === "share") rpmShare(b.closest(".rpm"));
  });

  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(rpmPaint).observe(host, { childList: true });
  document.addEventListener("books-ready", () => setTimeout(rpmPaint, 0));
})();
