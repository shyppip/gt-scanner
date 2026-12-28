// rptnow.js — 보고서 탭 "브리핑 뒤 움직임" 칸에 "지금 가격으로" 한 줄씩 더한다 (2026-12-28 11:50 개발 작업, 로드맵 G 확장).
// 까닭: 그 칸은 "브리핑 기준가 → 이 화면에 저장된 마지막 종가"만 셈해서, 저장 일봉이 브리핑 기준일에서 더 나아가지 않으면
//   모든 종목이 "0.0% · 기준일 뒤 0거래일"로만 보였다(2026-12-28 390px 화면에서 확인: 12/17 브리핑 · 저장 종가도 12/17).
// 하는 일: 관심종목 탭이 쓰는 지금 가격(watchnow.js 의 Stock Relay 값, window.watchNowGet)을 그대로 읽어
//   종목 줄마다 "지금 가격 $X(15분 늦은 체결가 · 시각) → 브리핑 기준가 대비 +Y% · 같은 때 QQQ(저장된 기준일 종가 대비) +Z%"를 보인다.
//   칸 맨 위에 "지금 가격 받기" 단추와 받은 시각 · 실패 이유 한 줄. 보고서 탭을 열 때 지금 가격이 하나도 없으면 한 번만 대신 받는다(watchNowLoad — 10초 안 다시 부르지 않음은 watchnow.js 가 지킨다).
// 6시간 넘게 거래가 없는 값(주말 · 휴장)은 "지금 가격"이라 적지 않고 "마지막 체결가 · 그 시각 · n시간 전 값"으로 적는다(watchnow.js wnOld 와 같은 기준).
// rptmove.js · report.js · watchnow.js 는 고치지 않는다: #reportBody 아래 .rpm 칸이 그려질 때(MutationObserver) 줄마다 .rpnow 를 붙인다. 글은 모두 textContent.
// 단순 가격 등락률(배당 · 분할 미반영)이며 지나간 움직임일 뿐 앞으로의 움직임이나 매수 · 매도 판단을 뜻하지 않는다.
(function () {
  // ── 계산부(화면 없이 node 로 시험 가능) ──
  const RPN_KEEP = 6 * 3600000;   // watchnow.js WN_KEEP 와 같은 6시간
  // base: 브리핑 기준가, g: watchNowGet 값 {price, at, live}, now: 지금(ms),
  // qb: 견줄 종목(QQQ)의 브리핑 기준일 저장 종가, qg: 견줄 종목의 watchNowGet 값.
  // 반환 {ok:false, why:"base"|"none"} 또는 {ok:true, price, chg, old, live, at, bench(비율|null), big(50% 넘게)}
  function rpnCalc(base, g, now, qb, qg) {
    if (!(typeof base === "number" && base > 0 && isFinite(base))) return { ok: false, why: "base" };
    if (!g || !(typeof g.price === "number" && g.price > 0 && isFinite(g.price)) || !(g.at > 0)) return { ok: false, why: "none" };
    const chg = g.price / base - 1;
    const bench = qb > 0 && qg && qg.price > 0 ? qg.price / qb - 1 : null;
    return { ok: true, price: g.price, chg, old: now - g.at > RPN_KEEP, live: !!g.live, at: g.at, bench, big: Math.abs(chg) >= 0.5 };
  }
  // 저장 일봉 rows([{d, c}])에서 day 의 종가 → 숫자 | null
  function rpnCloseOn(rows, day) {
    if (!Array.isArray(rows) || !day) return null;
    for (const r of rows) if (r && r.d === day && r.c > 0) return r.c;
    return null;
  }
  // 등락률 글: 0.0% · +1.2% · −3.4%
  function rpnPct(v) { return (Math.abs(v) < 0.00005 ? "0.0" : (v > 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1)) + "%"; }
  // ms → "12/27(일) 06:59"(한국시간)
  function rpnWhen(at) { const k = new Date(at + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + "(" + "일월화수목금토"[k.getUTCDay()] + ") " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); }
  // 지난 시간 글: "21시간 전" · "2일 3시간 전"
  function rpnAgo(at, now) { const h = Math.max(0, Math.floor((now - at) / 3600000)), d = Math.floor(h / 24); return (d ? d + "일" + (h % 24 ? " " + (h % 24) + "시간" : "") : h + "시간") + " 전"; }
  // 칸 맨 위 안내 나누기(2026-12-29 00:30 개발 작업, 로드맵 J · 후보 12): st = watchNowState() 값, hasLoad = watchNowLoad 가 있는지, hm = 시각 글 함수.
  //   반환 {msg: 평소 안내 글(""이면 감춤), why: 실패 까닭 원문(""이면 실패 줄 감춤), pre: 실패 줄 머리}. 실패 줄은 다른 칸과 같은 짧은 안내 + "까닭 보기"(topbar.js tpbPut)로 그린다.
  function rpnSayOf(st, hasLoad, hm) {
    const fix = t => String(t || "").replace("'지금 새로 받기'", "'지금 가격 받기'");
    if (!hasLoad || !st) return { msg: "지금 가격을 받는 기능(관심종목 탭)이 없어 저장 종가만 보입니다.", why: "", pre: "" };
    if (st.busy) return { msg: "지금 가격을 받는 중…", why: "", pre: "" };
    if (st.at) return { msg: "아래 파란 줄 = 지금 가격으로 본 등락(" + hm(st.at) + " 한국시간에 받음 · Stock Relay · 관심종목 탭과 같은 값).", why: st.msg ? fix(st.msg) : "", pre: "마지막 시도는 실패 · " };
    if (st.msg || st.stop) return { msg: "", why: fix(st.msg || st.stop), pre: "지금 가격: " };
    return { msg: "\"지금 가격 받기\"를 누르면 종목마다 지금 가격으로 본 등락이 파란 줄로 더해집니다.", why: "", pre: "" };
  }
  const RPN = { rpnCalc, rpnCloseOn, rpnPct, rpnWhen, rpnAgo, rpnSayOf, RPN_KEEP };
  if (typeof module !== "undefined" && module.exports) module.exports = RPN;
  if (typeof document === "undefined") return;

  // ── 화면 ──
  const BENCH = "QQQ";
  const css = document.createElement("style");
  css.textContent = ".rpnbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.rpnbar button{min-height:40px}"
    + ".rpnmsg{margin:0;font-size:12.5px;color:var(--soft);flex:1 1 180px;min-width:0;overflow-wrap:anywhere}.rpnmsg[hidden],.rpnwhy[hidden]{display:none!important}"
    + ".rpnwhy{flex:1 1 100%;min-width:0;font-size:12.5px;color:var(--soft)}"
    + ".rpnow{font-size:12.5px;color:var(--soft);overflow-wrap:anywhere;font-variant-numeric:tabular-nums;border-left:3px solid var(--ma20);padding-left:7px}"
    + ".rpnow b{font-weight:600;color:var(--ink)}.rpnow b.up{color:var(--up)}.rpnow b.dn{color:var(--down)}.rpnow .rpnold{color:var(--warn,#e0a83a)}";
  document.head.appendChild(css);
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const getNow = s => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(s) : null; } catch (e) { return null; } };
  const nowState = () => { try { return typeof window.watchNowState === "function" ? window.watchNowState() : null; } catch (e) { return null; } };
  const baseDay = t => { const m = /(\d{4}-\d{2}-\d{2})/.exec(String(t || "")); return m ? m[1] : null; };
  const P = { asked: false, poll: 0 };

  function rowFor(li, s) {
    let x = li.querySelector(":scope > .rpnow"); if (x) x.remove();
    const T = Date.now(), day = baseDay(s.baseline_time);
    const qb = typeof books !== "undefined" && books[BENCH] ? rpnCloseOn(books[BENCH].rows, day) : null;
    const R = rpnCalc(s.baseline_price, getNow(s.ticker), T, qb, s.ticker === BENCH ? null : getNow(BENCH));
    if (!R.ok) {
      const st = nowState();
      if (R.why === "base" || !st || !st.at) return;   // 기준가가 없거나 아직 한 번도 받지 않았으면 줄을 더하지 않는다(위 안내 한 줄이 말함)
      li.appendChild(mk("div", "rpnow", "지금 가격: 이번에 받은 값에 이 종목이 없습니다(지금 가격은 관심종목 · 저장 종목만 받습니다)."));
      return;
    }
    x = mk("div", "rpnow");
    x.appendChild(document.createTextNode((R.old ? "마지막 체결가 " : "지금 가격 ") + usd(R.price) + "("));
    if (R.old) x.appendChild(mk("span", "rpnold", rpnWhen(R.at) + " 한국시간 · " + rpnAgo(R.at, T) + " 값 · 그 뒤 거래 없음"));
    else x.appendChild(document.createTextNode(rpnWhen(R.at) + " 한국시간 · " + (R.live ? "실시간 참고 호가" : "15분 늦은 체결가")));
    x.appendChild(document.createTextNode(") → " + (day ? md(day) + " " : "") + "브리핑 기준가 대비 "));
    x.appendChild(mk("b", R.chg > 0.00005 ? "up" : R.chg < -0.00005 ? "dn" : "", rpnPct(R.chg)));
    if (s.ticker !== BENCH) x.appendChild(document.createTextNode(R.bench == null ? " · " + BENCH + " 은 견줄 값이 없음" : " · 같은 때 " + BENCH + "(" + (day ? md(day) + " 저장 종가 대비" : "기준일 종가 대비") + ") " + rpnPct(R.bench)));
    if (R.big) x.appendChild(mk("span", "rpnold", " · 50% 넘게 움직임 — 그 사이 주식 분할이 있었는지 확인하세요(분할을 맞추지 않음)"));
    li.appendChild(x);
  }

  function say(box) {
    let bar = box.querySelector(":scope > .rpnbar");
    if (!bar) {
      bar = mk("div", "rpnbar");
      const b = mk("button", "wbtn", "지금 가격 받기"); b.type = "button"; b.dataset.rpn = "load";
      bar.appendChild(b); bar.appendChild(mk("p", "rpnmsg"));
      const age = box.querySelector(":scope > .rpmage"); if (age) age.after(bar); else box.appendChild(bar);
    }
    if (!bar.querySelector(":scope > .rpnwhy")) bar.appendChild(mk("div", "rpnwhy"));   // 실패 줄(예전 막대에는 없을 수 있어 따로 붙인다)
    const st = nowState(), msg = bar.querySelector(".rpnmsg"), btn = bar.querySelector("button"), why = bar.querySelector(":scope > .rpnwhy");
    const hm = at => { const k = new Date(at + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
    const has = typeof window.watchNowLoad === "function", S = rpnSayOf(st, has, hm);
    btn.hidden = !(has && st); btn.disabled = !!(st && st.busy);
    msg.textContent = S.msg; msg.hidden = !S.msg;
    if (S.why && typeof tpbPut === "function") { why.hidden = false; tpbPut(why, S.why, "", S.pre); }   // 다른 칸과 같은 "지금 가격: 〈짧은 까닭〉 · 〈할 일〉" + "까닭 보기"(다시 받기는 옆 "지금 가격 받기" 단추)
    else if (S.why) { why.hidden = false; why.textContent = (S.pre === "지금 가격: " ? "지금 가격을 받지 못했습니다: " : "마지막 시도는 실패: ") + S.why; }
    else { why.hidden = true; if (why.tpbF) why.tpbF.key = null; why.classList.remove("uierr"); }
  }

  function paint() {
    const host = document.getElementById("reportBody"), box = host && host.querySelector(":scope > .rpm");
    if (!box || typeof R === "undefined" || !R.data) return;
    try {
      say(box);
      const stocks = (R.data.stocks || []).filter(s => s && s.ticker);
      box.querySelectorAll(":scope > .rpmlist > li.rpmrow").forEach((li, i) => { const s = stocks[i]; if (s) rowFor(li, s); });
    } catch (e) { /* 이 줄이 실패해도 저장 종가 칸은 그대로 둔다 */ }
  }

  function watchLoad() {   // 받기를 부른 뒤 busy 가 끝날 때까지 0.5초마다 보고(최대 25초) 다시 그린다
    let ok = false; try { ok = window.watchNowLoad() === true; } catch (e) { ok = false; }
    clearInterval(P.poll); const t0 = Date.now(); paint();
    P.poll = setInterval(() => { const st = nowState(); if (!st || !st.busy || Date.now() - t0 > 25000) { clearInterval(P.poll); paint(); } }, 500);
    return ok;
  }

  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest('button[data-rpn="load"]'); if (b) watchLoad(); });
  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(() => setTimeout(paint, 0)).observe(host, { childList: true });
  if (typeof onShow !== "undefined") {
    const prev = onShow.report;
    onShow.report = function () {
      if (typeof prev === "function") prev();
      setTimeout(() => {
        paint();
        const st = nowState(), stocks = typeof R !== "undefined" && R.data ? (R.data.stocks || []) : [];
        // 보고서 탭을 처음 열 때 지금 가격이 하나도 없고 멈춘 이유(연결 없음 · 거절)도 없으면 한 번만 대신 받는다
        if (!P.asked && st && !st.busy && !st.stop && stocks.length && !stocks.some(s => getNow(s.ticker))) { P.asked = true; watchLoad(); }
      }, 0);
    };
  }
})();
