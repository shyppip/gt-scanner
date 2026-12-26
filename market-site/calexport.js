// calexport.js — 일정 탭 "일정 내보내기" (2026-12-23 개발 작업). xexport.js(시장 탐색 "목록 내보내기")의 짝.
// 지금 걸어 둔 거르기(종류 · 관심종목만 · 중요도) 그대로의 일정을 고른 기간만큼 글 / 표(CSV)로 만들어 복사한다.
// 날짜 · 시각 · 별은 calendar.js 가 화면에 쓰는 값 그대로다(calKst · calStars · calMonthDay). 새 계산 · 예측 · 추천은 없고, 저장하는 것도 없다.
// calendar.js 의 render 가 그릴 때마다 calexPaint(일정 상자, 거른 일정 전부, 조건)을 부른다. 달력 보기에서도 고른 날이 아니라 거른 일정 전부를 넘겨받는다.
// Kalshi 확률은 몇 분마다 바뀌는 값이라 넣지 않는다.
const CALEX_FMTS = [["text", "글"], ["csv", "표(CSV)"]];
const CALEX_SPANS = [[7, "7일 안"], [14, "14일 안"], [31, "31일 안"], [0, "모두"]];
const CALEX_FOOT = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
// 시각 자리에 적을 글자 — 목록 화면과 같은 말
function calexWhen(it, k) {
  if (k.time) return k.time;
  return it.kind === "earn" ? (it.when === "pre" ? "미국 장 시작 전" : it.when === "post" ? "미국 장 마감 후" : "시각 미정") : it.kind === "holiday" ? "하루 종일" : it.kind === "div" ? (it.div === "pay" ? "지급일" : "그날 장 시작부터") : "시각 미정";
}
// entries = [{it, k}] 시간순. days 일 뒤(그날 포함)까지. 0 이면 모두. 화면에 남아 있는 "오늘" 묶음(하루 안에 지난 것)은 화면과 같이 둔다
function calexPick(entries, days, now) {
  if (!(days > 0)) return entries.slice();
  const last = calMonthDay(now + days * 86400000);
  return entries.filter(x => calMonthDay(x.k.ms) <= last);
}
// o = {fmt, words(거르기 말), span(기간 말), stars: it => 1~5, updated, now}
function calexText(list, o) {
  if (!list.length) return "";
  const p = n => String(n).padStart(2, "0"), day = x => calMonthDay(x.k.ms);
  if (o.fmt === "csv") {
    const out = [["date", "date_basis", "time_kst", "us_date", "us_time_et", "kind", "importance_1to5", "ticker", "title", "timing", "note", "source"]];
    list.forEach(x => out.push([day(x), x.k.us ? "미국 날짜" : "한국 날짜", x.k.time || null, x.it.date, x.k.us ? null : x.it.time_et, CAL_KINDS[x.it.kind], o.stars(x.it), x.it.sym || null, x.it.title, x.k.time ? null : calexWhen(x.it, x.k), x.it.note || null, x.it.src || null]));
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const t = new Date(o.now + 9 * 3600000);
  const L = ["미국 증시 일정 — " + o.words.concat(o.span).join(" · "), "모두 " + list.length + "건 · " + (t.getUTCMonth() + 1) + "/" + t.getUTCDate() + " " + p(t.getUTCHours()) + ":" + p(t.getUTCMinutes()) + " 한국시간에 만듦"];
  let last = "";
  list.forEach(x => {
    if (x.k.day + x.k.us !== last) { last = x.k.day + x.k.us; L.push("", "■ " + x.k.day + (x.k.us ? " 미국 날짜" : "")); }
    L.push("- " + calexWhen(x.it, x.k) + " · " + x.it.title + " (" + CAL_KINDS[x.it.kind] + " ★" + o.stars(x.it) + ")" + (x.k.time && x.k.ms < o.now ? " · 이미 지남" : ""));
  });
  L.push("", "시각은 한국시간. 시각이 없는 일정은 미국 날짜. ★ 1~5 는 시장 전체가 보통 크게 반응하는 종류인지를 이 화면 규칙으로 나눈 것으로, 결과나 주가 방향의 예측이 아닙니다.");
  L.push("일정은 바뀔 수 있습니다. 경제 지표·연준·실적·휴장은 " + (o.updated || "기록 없음") + " 한국시간에 정리.", "출처: " + [...new Set(list.map(x => String(x.it.src || "출처 미확인")))].join(", "), CALEX_FOOT);
  return L.join("\n");
}
if (typeof module !== "undefined") module.exports = { CALEX_FMTS, CALEX_SPANS, calexWhen, calexPick, calexText };

let calexPaint = () => {};
if (typeof document !== "undefined") (() => {
  if (!document.getElementById("calBody")) return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#calexBox>.wbtn{align-self:flex-start}#calexPanel[hidden]{display:none}#calexBox .seg button{min-height:40px}#calexBox .calexa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#calexBox p{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const box = mk("section", "calexBox", "wxbox"), btn = mk("button", "calexBtn", "wbtn", "일정 내보내기 ▾"), panel = mk("div", "calexPanel", "wxpanel");
  box.setAttribute("aria-label", "일정 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "calexPanel");
  let fmt = "text", days = 7, entries = [], opt = null;
  const say = mk("span", "calexState", "wqstate"); say.setAttribute("role", "status");
  const seg = (label, opts, get, put) => { const g = mk("div", "", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    opts.forEach(([v, w]) => { const b = mk("button", "", "", w); b.setAttribute("aria-pressed", String(v === get())); b.addEventListener("click", () => { put(v); [...g.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); say.textContent = ""; fill(); }); g.appendChild(b); }); return g; };
  const ta = mk("textarea", "calexText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "calexa"), copy = mk("button", "calexCopy", "wbtn on", "복사"), note = mk("p", "calexNote", "wqnote");
  acts.append(copy, say);
  panel.append(seg("형식", CALEX_FMTS, () => fmt, v => { fmt = v; }), seg("언제까지", CALEX_SPANS, () => days, v => { days = v; }), ta, acts, note);
  box.append(btn, panel);

  function fill() {
    if (panel.hidden || !opt) return;
    const now = Date.now(), list = calexPick(entries, days, now);
    const t = calexText(list, { fmt, words: opt.words, span: days ? "앞으로 " + days + "일" : "남은 일정 모두", stars: opt.stars, updated: opt.updated, now });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "csv" ? "pre" : "pre-wrap"; ta.hidden = !t; copy.disabled = !t;
    note.textContent = !t ? "이 기간에는 조건에 맞는 일정이 없습니다. 기간을 늘리거나 위의 거르기를 바꿔 보세요."
      : "위에서 고른 조건(" + opt.words.join(" · ") + ") " + entries.length + "건 가운데 " + list.length + "건" + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. 설명과 출처까지 들어가고, 없는 값은 빈칸" : " · 날짜별로 묶은 글. 출처와 정리 시각이 함께 들어감") + " · 시장이 본 확률(Kalshi)은 빠짐";
  }
  calexPaint = (parent, list, o) => { entries = list; opt = o; if (list.length) { parent.appendChild(box); fill(); } };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "일정 내보내기 ▾" : "일정 내보내기 접기 ▴"; say.textContent = ""; fill(); });
  copy.addEventListener("click", async () => {
    const t = ta.value; let ok = false; if (!t) return;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    say.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  if (typeof currentTab !== "undefined" && currentTab === "calendar" && onShow.calendar) onShow.calendar();
})();
