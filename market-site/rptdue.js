// rptdue.js — 보고서 탭 종목 후보의 "다음 일정"에 날짜가 지났는지 · 며칠 남았는지 표시 (2026-12-27 개발 작업, 로드맵 G 확장).
// 브리핑(data/report.json)은 며칠 전 것일 수 있어 "다음 일정: 12/23 PCE" 가 이미 지난 일정인지 화면만 보고는 알기 어려웠다.
// 브리핑에 적힌 "M/D …" 글을 " · " 로 나눠 조각마다 미국 동부 날짜 기준 오늘과 견준다: "지남 · 4일 전" / "오늘" / "3일 뒤" / "날짜 없음".
// 연도는 브리핑 날짜(date_kst)의 연도로 짐작한다(그 날짜에서 반년 넘게 앞이면 다음 해, 반년 넘게 뒤면 앞 해).
// report.js 는 고치지 않는다: #reportBody 가 다시 그려질 때(MutationObserver) 그 dd 만 조각으로 바꿔 쓴다(글은 모두 textContent).
// 브리핑에 적힌 일정 글을 옮길 뿐 새 일정 · 해석 · 순위를 만들지 않는다. 앞으로의 일정은 일정 탭(calendar.js)에서 본다.
(function () {
  // ── 계산부(화면 없이 node 로 시험 가능) ──
  const ymd = (y, m, d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  // 두 날짜(YYYY-MM-DD) 사이 달력 일수 b − a
  function rpdDays(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
  // "12/23 PCE·신규주택판매" 의 앞 M/D 를 브리핑 날짜 baseDay(YYYY-MM-DD) 근처의 YYYY-MM-DD 로. 없거나 틀린 날짜면 null.
  function rpdDate(part, baseDay) {
    const m = /^\s*(\d{1,2})\/(\d{1,2})(?!\d)/.exec(String(part || ""));
    if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(String(baseDay || ""))) return null;
    const mo = +m[1], d = +m[2];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    let y = +baseDay.slice(0, 4), s = ymd(y, mo, d);
    const t = new Date(s + "T00:00:00Z");
    if (t.getUTCMonth() + 1 !== mo || t.getUTCDate() !== d) return null;   // 2/30 같은 날짜
    const gap = rpdDays(baseDay, s);
    if (gap < -183) s = ymd(y + 1, mo, d); else if (gap > 183) s = ymd(y - 1, mo, d);
    return s;
  }
  // next_event 글 → [{text, day(YYYY-MM-DD|null), diff(day − 오늘 달력 일수, 음수면 지남 | null)}]
  //   " · "(앞뒤 띄어쓰기 있는 가운뎃점)로만 나눈다. "PCE·신규주택판매" 처럼 붙은 가운뎃점은 같은 날 일정이라 나누지 않는다.
  function rpdParts(text, baseDay, today) {
    const t = String(text || "").trim(); if (!t) return [];
    return t.split(/\s+·\s+/).filter(Boolean).map(p => {
      const day = rpdDate(p, baseDay);
      return { text: p, day, diff: day && today ? rpdDays(today, day) : null };
    });
  }
  // 조각의 표시 글: 지남 · n일 전 / 오늘 / n일 뒤 / 날짜 없음
  function rpdSay(p) {
    if (!p || !p.day || p.diff == null) return { cls: "na", say: "날짜 없음" };
    if (p.diff < 0) return { cls: "past", say: "지남 · " + (-p.diff) + "일 전" };
    if (p.diff === 0) return { cls: "today", say: "오늘" };
    return { cls: "soon", say: p.diff + "일 뒤" };
  }
  // 여러 종목의 조각 묶음 → {dated, past, today, soon}
  function rpdCount(lists) {
    const o = { dated: 0, past: 0, today: 0, soon: 0 };
    (lists || []).forEach(ps => (ps || []).forEach(p => { if (!p.day || p.diff == null) return; o.dated++; if (p.diff < 0) o.past++; else if (p.diff === 0) o.today++; else o.soon++; }));
    return o;
  }
  const RPD = { rpdDays, rpdDate, rpdParts, rpdSay, rpdCount };
  if (typeof module !== "undefined" && module.exports) module.exports = RPD;
  if (typeof document === "undefined") return;
  window.RPD = RPD;

  // ── 화면 ──
  const css = document.createElement("style");
  css.textContent = ".rpdlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}"
    + ".rpdlist li{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}"
    + ".rpdtag{font-size:12px;line-height:1.2;padding:2px 7px;border-radius:999px;border:1px solid var(--line);white-space:nowrap;font-variant-numeric:tabular-nums}"
    + ".rpdtag.past{color:var(--muted)}.rpdtag.today{color:var(--ma5);border-color:var(--ma5)}.rpdtag.soon{color:var(--ma20);border-color:var(--ma20)}.rpdtag.na{color:var(--muted);border-style:dashed}"
    + ".rpdlist li.past .rpdtxt{color:var(--muted)}"
    + ".rpdnote{margin:6px 0 0;font-size:12.5px;color:var(--soft);display:flex;flex-direction:column;gap:6px}"
    + "button.rpdcal{font:inherit;font-size:13px;color:var(--ma20);background:none;border:1px solid var(--line);border-radius:10px;min-height:44px;padding:0 14px;align-self:flex-start;cursor:pointer}"
    + "button.rpdcal:active{background:var(--line)}button.rpdcal:focus-visible{outline:2px solid var(--ma20);outline-offset:2px}";
  document.head.appendChild(css);

  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  // 미국 동부(뉴욕) 오늘 날짜 — 일정은 미국 날짜로 적혀 있다
  const todayEt = () => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); } catch (e) { return null; } };

  function rpdPaint() {
    const host = document.getElementById("reportBody");
    if (!host || typeof R === "undefined" || R.state !== "ok" || !R.data || !Array.isArray(R.data.stocks)) return;
    if (host.querySelector(".rpdnote")) return;   // 이미 그림(report.js 가 다시 그리면 사라지므로 다시 들어옴)
    const items = host.querySelectorAll("li.rstock");
    if (!items.length) return;
    const today = todayEt(), base = R.data.date_kst, all = [];
    items.forEach((li, i) => {
      const s = R.data.stocks[i]; if (!s || !s.next_event) return;
      let dd = null;
      li.querySelectorAll("dl.rfacts > div").forEach(row => { const dt = row.querySelector("dt"); if (dt && dt.textContent.trim() === "다음 일정") dd = row.querySelector("dd"); });
      if (!dd || dd.dataset.rpd) return;
      const ps = rpdParts(s.next_event, base, today); all.push(ps);
      if (!ps.length) return;
      const ul = mk("ul", "rpdlist");
      ps.forEach(p => {
        const sy = rpdSay(p), row = mk("li", sy.cls);
        row.appendChild(mk("span", "rpdtxt", p.text));
        const tag = mk("span", "rpdtag " + sy.cls, sy.say);
        if (p.day) tag.setAttribute("aria-label", p.day + " · " + sy.say);
        row.appendChild(tag);
        ul.appendChild(row);
      });
      dd.dataset.rpd = "1"; dd.textContent = ""; dd.appendChild(ul);
    });
    const list = host.querySelectorAll("ol.rlist"), stockList = list.length ? list[list.length - 1] : null;
    if (!stockList || !today) return;
    const c = rpdCount(all), note = mk("div", "rpdnote");
    note.setAttribute("role", "note");
    note.appendChild(mk("span", "", "다음 일정 옆 표시: 브리핑에 적힌 날짜를 미국 동부 날짜 오늘(" + md(today) + ")과 견준 것"
      + (c.dated ? " — 날짜가 적힌 일정 " + c.dated + "개 가운데 지남 " + c.past + "개 · 오늘 " + c.today + "개 · 남음 " + c.soon + "개." : ".")
      + " 연도는 브리핑 날짜(" + (base || "모름") + ")로 짐작했고, 일정이 바뀌었는지는 확인하지 않았습니다."));
    if (c.dated && c.past === c.dated) note.appendChild(mk("span", "", "브리핑의 일정이 모두 지났습니다. 앞으로의 일정은 일정 탭에서 볼 수 있습니다."));
    if (typeof showTab === "function") {
      const b = mk("button", "rpdcal", "일정 탭에서 앞으로의 일정 보기 \u203a"); b.type = "button";
      b.addEventListener("click", () => { showTab("calendar"); scrollTo({ top: 0 }); });
      note.appendChild(b);
    }
    stockList.after(note);
  }

  const host = document.getElementById("reportBody");
  if (host && typeof MutationObserver === "function") new MutationObserver(rpdPaint).observe(host, { childList: true });
  document.addEventListener("books-ready", () => setTimeout(rpdPaint, 0));
})();
