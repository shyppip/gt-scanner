// rptcopy.js — 보고서 탭 "보고서 글 한 번에 복사" (2026-12-28 14:10 개발 작업, 13:50 메모의 다음 후보 "보고서 탭 두 '글로 복사'를 한 번에 묶어 복사").
// 까닭: 보고서 탭에는 "브리핑 뒤 움직임" 칸의 "글로 복사"(rptmove.js rpmText)와 테마 ETF 움직임의 "글로 복사"(rptetf.js rteText)가 따로 있어,
//   블로그 · 메모에 한 번에 옮기려면 두 번 복사해 두 번 붙여 넣어야 했고, 끝 안내 문구도 두 번 들어갔다.
// 하는 일: "브리핑 뒤 움직임" 칸 바로 아래에 단추 하나. 누르면
//   ① 머리(브리핑 날짜 · 글 만든 때) ② 브리핑에 적힌 테마 순위(순위 · 이름 · 묶음 · 판정 · 점수, 브리핑 값 그대로) · 종목 후보(티커 · 이름 · 역할 · 다음 일정)
//   ③ rpmText 글 ④ rteText 글(테마 ETF 움직임을 받았을 때만, 안 받았으면 "아직 받지 않음" 한 줄) 을 빈 줄로 이어 붙이고,
//   각 글 끝의 같은 안내 문구는 빼고 맨 끝에 한 번만 붙인다. 새로 부르는 일 없음(이미 받은 값 · 저장 일봉만).
// rptmove.js 는 고치지 않는다(window.RPM.rpmText 를 씀). rptetf.js 에는 받은 값을 읽는 window.rteGot() 한 줄만 더함.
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
  // d = report.json, mv = rpmText 글 | "", etf = rteText 글 | "" | null(받지 않음), now = ms → 글 | ""(브리핑 없음)
  function rpbText(d, mv, etf, now) {
    if (!d) return "";
    const p2 = n => String(n).padStart(2, "0");
    const out = [];
    let head = "[내 브리핑 글 묶음] 브리핑 " + (d.date_kst || "날짜 모름");
    if (now > 0) { const k = new Date(now + 9 * 3600000); head += " · 글 만든 때 " + (k.getUTCMonth() + 1) + "/" + k.getUTCDate() + " " + p2(k.getUTCHours()) + ":" + p2(k.getUTCMinutes()) + " 한국시간"; }
    out.push(head);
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
  const RPB = { rpbStrip, rpbBrief, rpbText, RPB_END };
  if (typeof module !== "undefined" && module.exports) module.exports = RPB;
  if (typeof document === "undefined") return;

  // ── 화면 ──
  const css = document.createElement("style");
  css.textContent = ".rpb{display:flex;flex-direction:column;gap:6px}.rpb>button{align-self:flex-start;min-height:40px}"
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
    box.appendChild(b);
    box.appendChild(mk("p", "rpbhelp", "브리핑 테마 순위 · 종목 후보 + 위 \"브리핑 뒤 움직임\" + 받은 테마 ETF 움직임을 한 글로 묶습니다(새로 부르는 일 없음)."));
    const w = mk("div", "rpbw"); w.hidden = true;
    const ta = mk("textarea"); ta.readOnly = true; ta.rows = 10; ta.setAttribute("aria-label", "보고서 글 묶음");
    w.appendChild(ta); w.appendChild(mk("p", "rpbsay"));
    box.appendChild(w);
    after.after(box);
  }

  async function copyAll(box) {
    const d = data(), w = box && box.querySelector(".rpbw"); if (!w || !d) return;
    const ta = w.querySelector("textarea"), say = w.querySelector(".rpbsay"), now = Date.now();
    const getLive = sym => { try { return typeof window.watchNowGet === "function" ? window.watchNowGet(sym) : null; } catch (e) { return null; } };
    let mv = "", etf = null;
    try { if (window.RPM && typeof window.RPM.rpmText === "function") mv = window.RPM.rpmText(d, sym => (typeof books !== "undefined" && books[sym] ? books[sym].rows : null), todayKst(), getLive, now); } catch (e) { mv = ""; }
    try {
      const g = typeof window.rteGot === "function" ? window.rteGot() : null;
      if (g && window.RTE && typeof window.RTE.rteText === "function") etf = window.RTE.rteText(d, g.rows, g.day, g.at);
    } catch (e) { etf = null; }
    const t = rpbText(d, mv, etf, now);
    w.hidden = false; ta.value = t; ta.scrollTop = 0;
    if (!t) { say.textContent = "글로 만들 브리핑이 없습니다."; return; }
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    say.textContent = (ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.")
      + (etf == null ? " (테마 ETF 움직임은 아직 받지 않아 빠졌습니다.)" : "");
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('button[data-rpb="copy"]'); if (!b) return;
    copyAll(b.closest(".rpb"));
  });
  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(() => setTimeout(paint, 0)).observe(host, { childList: true });
  document.addEventListener("books-ready", () => setTimeout(paint, 0));
  if (typeof onShow !== "undefined") { const prev = onShow.report; onShow.report = function () { if (typeof prev === "function") prev(); setTimeout(paint, 0); }; }
})();
