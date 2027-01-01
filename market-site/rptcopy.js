// rptcopy.js — 보고서 탭 "보고서 글 한 번에 복사" (2026-12-28 14:10 개발 작업, 13:50 메모의 다음 후보 "보고서 탭 두 '글로 복사'를 한 번에 묶어 복사").
// 까닭: 보고서 탭에는 "브리핑 뒤 움직임" 칸의 "글로 복사"(rptmove.js rpmText)와 테마 ETF 움직임의 "글로 복사"(rptetf.js rteText)가 따로 있어,
//   블로그 · 메모에 한 번에 옮기려면 두 번 복사해 두 번 붙여 넣어야 했고, 끝 안내 문구도 두 번 들어갔다.
// 하는 일: "브리핑 뒤 움직임" 칸 바로 아래에 단추 하나. 누르면
//   ① 머리(브리핑 날짜 · 글 만든 때) ② 브리핑에 적힌 테마 순위(순위 · 이름 · 묶음 · 판정 · 점수, 브리핑 값 그대로) · 종목 후보(티커 · 이름 · 역할 · 다음 일정)
//   ③ rpmText 글 ④ rteText 글(테마 ETF 움직임을 받았을 때만, 안 받았으면 "아직 받지 않음" 한 줄) 을 빈 줄로 이어 붙이고,
//   각 글 끝의 같은 안내 문구는 빼고 맨 끝에 한 번만 붙인다. 새로 부르는 일 없음(이미 받은 값 · 저장 일봉만).
// rptmove.js 는 고치지 않는다(window.RPM.rpmText 를 씀). rptetf.js 에는 받은 값을 읽는 window.rteGot() 한 줄만 더함.
// (14:31) 머리 아래 "[자료 기준]" 줄(rpbSources): 저장 일봉 마지막 거래일 · 지금 가격 받은 시각 · 테마 ETF 받은 시각.
// (2027-01-02 03:10) 단추 옆 "앱으로 보내기"(휴대폰 공유 창): 복사와 같은 글을 navigator.share 로. 닫으면 취소 알림, 막히면 같은 글을 대신 복사(rpbShareTitle · rpbShareOutcome).
// 글은 모두 textContent / textarea.value. 브리핑 값을 옮길 뿐 새 점수 · 순위 · 매수 · 매도 판단을 만들지 않는다.
(function () {
  // ── 계산부(화면 없이 node 로 시험 가능) ──
  const RPB_END = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
  const RPB_PAST = "지난 움직임일 뿐";
  // 글에서 끝 안내 문구(RPB_END)와 "지난 움직임일 뿐 …" 줄을 뺌 → 남은 줄 배열
  function rpbStrip(t) {
    if (!t) return [];
    return String(t).split("\n").filter(L => L !== RPB_END && L.indexOf(RPB_PAST) === -1);
  }
  // 브리핑에 적힌 테마 순위 · 종목 후보를 글 줄로(브리핑 값 그대로)
  function rpbBrief(d) {
    const out = [];
    if (!d) return out;
    const th = Array.isArray(d.themes) ? d.themes : [], st = Array.isArray(d.stocks) ? d.stocks : [];
    if (th.length) {
      out.push("[브리핑 테마 순위] (브리핑에 적힌 값 그대로)");
      th.forEach((t, i) => {
        if (!t) return;
        let L = (t.rank != null ? t.rank : i + 1) + ". " + String(t.name || "(이름 없음)");
        if (t.group) L += " · " + String(t.group);
        if (t.rating) L += " · 판정 " + String(t.rating);
        if (t.score != null && t.score !== "") L += " · 점수 " + String(t.score);
        out.push(L);
      });
    }
    if (st.length) {
      if (out.length) out.push("");
      out.push("[브리핑 종목 후보] (브리핑에 적힌 값 그대로)");
      st.forEach((s, i) => {
        if (!s) return;
        let L = (s.rank != null ? s.rank : i + 1) + ". " + String(s.ticker || "?") + (s.name ? " " + String(s.name) : "");
        if (s.role) L += " · " + String(s.role);
        if (s.next_event) L += " · 다음 일정 " + String(s.next_event);
        out.push(L);
      });
    }
    return out;
  }
  // (2026-12-28 14:31 개발 작업) 묶음 글 머리 아래 "[자료 기준]" — 글에 든 값이 언제 것인지 한곳에.
  // d = report.json, rowsOf(sym) → 저장 일봉 [{d,c}] | null, liveOf(sym) → {price, at, live} | null, etfAt = 테마 ETF 받은 ms | null, now = ms
  // → 줄 배열(브리핑 없음 → []). 새로 부르는 일 없음. 지금 가격은 6시간 안(RPB_KEEP)의 것만 셈(rptmove.js RPM_KEEP 와 같음).
  const RPB_KEEP = 6 * 3600000;
  function rpbKst(at) { const k = new Date(at + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); }
  function rpbSources(d, rowsOf, liveOf, etfAt, now) {
    if (!d) return [];
    const st = Array.isArray(d.stocks) ? d.stocks : [], syms = [];
    st.forEach(s => { if (s && s.ticker && syms.indexOf(String(s.ticker)) === -1) syms.push(String(s.ticker)); });
    const out = ["[자료 기준] (이 글에 든 값이 언제 것인지)"];
    // ① 저장 일봉: 브리핑 종목 가운데 저장 일봉이 있는 수, 그 마지막 날짜 범위
    let nRows = 0, lo = null, hi = null;
    syms.forEach(t => {
      let rows = null; try { rows = typeof rowsOf === "function" ? rowsOf(t) : null; } catch (e) { rows = null; }
      if (!Array.isArray(rows) || !rows.length) return;
      let last = null; rows.forEach(r => { if (r && typeof r.d === "string" && r.c > 0 && (last == null || r.d > last)) last = r.d; });
      if (!last) return;
      nRows++; if (lo == null || last < lo) lo = last; if (hi == null || last > hi) hi = last;
    });
    if (!syms.length) out.push("- 저장 일봉: 브리핑 종목 없음");
    else if (!nRows) out.push("- 저장 일봉: 브리핑 종목 " + syms.length + "개 가운데 저장 일봉 있는 종목 없음");
    else {
      let L = "- 저장 일봉(확정 종가): 브리핑 종목 " + syms.length + "개 가운데 " + nRows + "개, 마지막 거래일 " + (lo === hi ? lo : lo + " ~ " + hi);
      // 기준일 = 브리핑 기준가 날짜(baseline_time 안 YYYY-MM-DD, 미국 거래일) 가운데 가장 늦은 것. 한국 날짜(date_kst)와 견주지 않음.
      let bd = null; st.forEach(s => { const m = /(\d{4}-\d{2}-\d{2})/.exec(String(s && s.baseline_time || "")); if (m && (bd == null || m[1] > bd)) bd = m[1]; });
      if (bd && hi <= bd) L += " — 브리핑 기준가 날짜(" + bd + ") 뒤 저장 종가 아직 없음";
      else if (bd) L += " (브리핑 기준가 날짜 " + bd + " 뒤 종가 있음)";
      out.push(L);
    }
    // ② 지금 가격(관심종목 탭에서 받은 값)
    let nLive = 0, a0 = null, a1 = null, kinds = {};
    syms.forEach(t => {
      let g = null; try { g = typeof liveOf === "function" ? liveOf(t) : null; } catch (e) { g = null; }
      if (!g || !(g.price > 0) || !isFinite(g.price) || !(g.at > 0) || (now > 0 && now - g.at > RPB_KEEP)) return;
      nLive++; if (a0 == null || g.at < a0) a0 = g.at; if (a1 == null || g.at > a1) a1 = g.at;
      kinds[g.live ? "실시간 참고 호가" : "15분 늦은 체결가"] = 1;
    });
    if (!nLive) out.push("- 지금 가격: 6시간 안에 받은 값 없음(관심종목 탭 · 보고서 탭 \"지금 가격 받기\"로 받을 수 있음)");
    else out.push("- 지금 가격: " + nLive + "개 종목, " + (rpbKst(a0) === rpbKst(a1) ? rpbKst(a0) : rpbKst(a0) + " ~ " + rpbKst(a1)) + " 한국시간 · " + Object.keys(kinds).join(" · ") + " · Stock Relay");
    // ③ 테마 ETF
    out.push(etfAt > 0 ? "- 테마 ETF 일봉: " + rpbKst(etfAt) + " 한국시간에 받음 · Stock Relay(20분 넘게 늦은 값까지)" : "- 테마 ETF 일봉: 아직 받지 않음");
    out.push("- 브리핑 테마 · 종목 후보: 보고서(" + (d.date_kst || "날짜 모름") + ")에 적힌 값 그대로");
    return out;
  }
  // d = report.json, mv = rpmText 글 | "", etf = rteText 글 | "" | null(받지 않음), now = ms, src = rpbSources 줄 배열(없으면 뺌) → 글 | ""(브리핑 없음)
  function rpbText(d, mv, etf, now, src) {
    if (!d) return "";
    const p2 = n => String(n).padStart(2, "0");
    const out = [];
    let head = "[내 브리핑 글 묶음] 브리핑 " + (d.date_kst || "날짜 모름");
    if (now > 0) { const k = new Date(now + 9 * 3600000); head += " · 글 만든 때 " + (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()) + " 한국시간"; }
    out.push(head);
    if (Array.isArray(src) && src.length) { out.push(""); src.forEach(L => out.push(String(L))); }
    const b = rpbBrief(d);
    if (b.length) { out.push(""); b.forEach(L => out.push(L)); }
    const m = rpbStrip(mv);
    out.push("");
    if (m.length) m.forEach(L => out.push(L)); else out.push("[브리핑 뒤 움직임] 셈한 종목 없음(저장 일봉이 있는 종목이 없음)");
    out.push("");
    if (etf == null) out.push("[테마 ETF 브리핑 뒤 움직임] 아직 받지 않음 — 보고서 탭 \"테마 ETF 움직임 받기\"를 누른 뒤 다시 복사하면 들어갑니다.");
    else { const e = rpbStrip(etf); if (e.length) e.forEach(L => out.push(L)); else out.push("[테마 ETF 브리핑 뒤 움직임] 셈한 테마 ETF 없음"); }
    out.push("");
    out.push("단순 종가 등락률(배당 미포함)이며 지난 움직임일 뿐 앞으로의 움직임이나 매수 · 매도 판단을 뜻하지 않습니다.");
    out.push(RPB_END);
    return out.join("\n");
  }
  // (2027-01-02 03:10 개발 작업) "앱으로 보내기" 공유 창 제목 — "내 브리핑 글 묶음 · 브리핑 2026-12-28 · 테마 5개 · 종목 후보 8개"
  // d = report.json(없으면 "내 브리핑 글 묶음"만). 날짜 없으면 날짜 칸 빠짐, 0 개인 묶음은 빠짐. 브리핑 값을 세기만 함(새 판단 없음)
  function rpbShareTitle(d) {
    const c = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim(), parts = ["내 브리핑 글 묶음"];
    if (!d) return parts[0];
    const cnt = a => Array.isArray(a) ? a.filter(Boolean).length : 0, nt = cnt(d.themes), ns = cnt(d.stocks), dt = c(d.date_kst);
    if (dt) parts.push("브리핑 " + dt);
    if (nt) parts.push("테마 " + nt + "개");
    if (ns) parts.push("종목 후보 " + ns + "개");
    return parts.join(" · ");
  }
  // 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". etfexport.js etfxShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
  function rpbShareOutcome(err) {
    if (err == null) return "ok";
    const n = typeof err === "string" ? err : err && err.name;
    return n === "AbortError" ? "cancel" : "copy";
  }
  const RPB = { rpbStrip, rpbBrief, rpbText, rpbSources, rpbKst, rpbShareTitle, rpbShareOutcome, RPB_END, RPB_KEEP };
  if (typeof module !== "undefined" && module.exports) module.exports = RPB;
  if (typeof document === "undefined") return;

  // ── 화면 ──
  const css = document.createElement("style");
  css.textContent = ".rpb{display:flex;flex-direction:column;gap:6px}.rpb>button{align-self:flex-start;min-height:40px}.rpbacts{display:flex;flex-wrap:wrap;gap:6px}.rpbacts>button{min-height:40px}"
    + ".rpb .rpbhelp{margin:0;font-size:12px;color:var(--muted)}"
    + ".rpbw{display:flex;flex-direction:column;gap:4px;min-width:0}.rpbw textarea{width:100%;box-sizing:border-box;min-height:140px;font-size:12px;white-space:pre-wrap}"
    + ".rpbsay{margin:0;font-size:12px;color:var(--soft)}";
  document.head.appendChild(css);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const todayKst = () => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) { return null; } };
  const data = () => (typeof R !== "undefined" && R && R.state === "ok" && R.data ? R.data : null);

  function paint() {
    const host = document.getElementById("reportBody"); if (!host || !data()) return;
    if (host.querySelector(":scope > .rpb")) return;
    const after = host.querySelector(":scope > .rpm"); if (!after) return;
    const box = mk("div", "rpb");
    const b = mk("button", "wbtn", "보고서 글 한 번에 복사"); b.type = "button"; b.dataset.rpb = "copy";
    b.title = "브리핑 테마 · 종목 후보, 브리핑 뒤 움직임, 받은 테마 ETF 움직임을 한 글로 묶어 복사합니다";
    const acts = mk("div", "rpbacts"); acts.appendChild(b);
    // 앱으로 보내기(2027-01-02 03:10): 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
    const sh = mk("button", "wbtn", "앱으로 보내기"); sh.type = "button"; sh.dataset.rpb = "share";
    sh.title = "같은 글 묶음을 휴대폰 공유 창으로 메모 · 메신저 앱에 보냅니다(막히면 대신 복사)";
    sh.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";
    acts.appendChild(sh);
    box.appendChild(acts);
    box.appendChild(mk("p", "rpbhelp", "브리핑 테마 순위 · 종목 후보 + 위 \"브리핑 뒤 움직임\" + 받은 테마 ETF 움직임을 한 글로 묶고, 맨 위에 값들이 언제 것인지(자료 기준)를 적습니다(새로 부르는 일 없음)."));
    const w = mk("div", "rpbw"); w.hidden = true;
    const ta = mk("textarea"); ta.readOnly = true; ta.rows = 10; ta.setAttribute("aria-label", "보고서 글 묶음");
    w.appendChild(ta); w.appendChild(mk("p", "rpbsay"));
    box.appendChild(w);
    after.after(box);
  }

  // 복사 · 앱으로 보내기가 함께 쓰는 글 만들기 → { t, etf } | null
  function buildAll(d) {
    const now = Date.now();
    const getLive = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
    const rowsOf = sym => (typeof books !== "undefined" && books[sym] ? books[sym].rows : null);
    let mv = "", etf = null, etfAt = null, src = [];
    try { if (window.RPM && typeof window.RPM.rpmText === "function") mv = window.RPM.rpmText(d, sym => (typeof books !== "undefined" && books[sym] ? books[sym].rows : null), todayKst(), getLive, now); } catch (e) { mv = ""; }
    try {
      const g = typeof window.rteGot === "function" ? window.rteGot() : null;
      if (g && window.RTE && typeof window.RTE.rteText === "function") { etf = window.RTE.rteText(d, g.rows, g.day, g.at); etfAt = g.at > 0 ? g.at : null; }
    } catch (e) { etf = null; }
    if (etf == null) etfAt = null;
    try { src = rpbSources(d, rowsOf, getLive, etfAt, now); } catch (e) { src = []; }
    return { t: rpbText(d, mv, etf, now, src), etf };
  }
  async function copyText(ta, t) {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  }
  const RPB_NOETF = " (테마 ETF 움직임은 아직 받지 않아 빠졌습니다.)";
  async function copyAll(box) {
    const d = data(), w = box && box.querySelector(".rpbw"); if (!w || !d) return;
    const ta = w.querySelector("textarea"), say = w.querySelector(".rpbsay");
    const { t, etf } = buildAll(d);
    w.hidden = false; ta.value = t; ta.scrollTop = 0;
    if (!t) { say.textContent = "글로 만들 브리핑이 없습니다."; return; }
    const ok = await copyText(ta, t);
    say.textContent = (ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.")
      + (etf == null ? RPB_NOETF : "");
  }
  // 앱으로 보내기: 복사와 같은 글을 글상자에도 보여 주고 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  async function shareAll(box) {
    const d = data(), w = box && box.querySelector(".rpbw"); if (!w || !d) return;
    const ta = w.querySelector("textarea"), say = w.querySelector(".rpbsay");
    const { t, etf } = buildAll(d);
    w.hidden = false; ta.value = t; ta.scrollTop = 0;
    if (!t) { say.textContent = "보낼 브리핑 글이 없습니다."; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: rpbShareTitle(d), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = rpbShareOutcome(err), tail = etf == null ? RPB_NOETF : "";
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)." + tail; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; return; }
    const ok = await copyText(ta, t);
    say.textContent = (ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.") + tail;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('button[data-rpb]'); if (!b) return;
    if (b.dataset.rpb === "copy") copyAll(b.closest(".rpb"));
    else if (b.dataset.rpb === "share") shareAll(b.closest(".rpb"));
  });
  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(() => setTimeout(paint, 0)).observe(host, { childList: true });
  document.addEventListener("books-ready", () => setTimeout(paint, 0));
  if (typeof onShow !== "undefined") { const prev = onShow.report; onShow.report = function () { if (typeof prev === "function") prev(); setTimeout(paint, 0); }; }
})();
