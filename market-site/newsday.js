// newsday.js — 뉴스 탭 날짜별 묶음 머리 (2026-12-23, 개발 작업).
// 기사 목록에는 날짜 구분이 없어, 며칠 지난 기사인지 줄마다 작은 글씨를 읽어야 했다. 이 파일은 날짜가 바뀌는 곳마다
// "12/18(금) · 5일 전 · 9건" 머리를 끼운다. 내려가는 동안 화면 맨 위에 붙어 있고, 누르면 그 날짜 기사만 접히고 다시 누르면 펼쳐진다.
// - 날짜는 미국 날짜(뉴욕)다. 기사 시각(time_utc)을 알면 뉴욕 날짜로 바꾸고, 모르면 옮길 때 적은 day_et, 둘 다 없으면 "날짜 미확인".
//   줄의 "한국시간"과 하루 다를 수 있어 목록 위에 그 말을 적는다.
// - 기사 순서 · 내용 · 거르기는 건드리지 않는다. 그래서 같은 날짜가 떨어져 또 나오면 뒤의 머리에 "이어서"를 붙인다.
// - news.js 가 #newsBody 를 다시 그릴 때마다 MutationObserver(childList 만)로 다시 붙인다. 접은 날짜는 화면을 닫을 때까지만 기억한다.
// index.html 에서 news.js 뒤에 둔다. 글자는 textContent 로만 넣는다.

const NDAY_ET = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
// 시각 → 뉴욕 날짜 "yyyy-mm-dd"
function ndayEt(t) { const d = new Date(t); if (isNaN(d)) return ""; const p = {}; NDAY_ET.formatToParts(d).forEach(x => { p[x.type] = x.value; }); return p.year + "-" + p.month + "-" + p.day; }
// 기사 → 묶을 날짜. 모르면 ""
function ndayOf(it) {
  if (it && it.time_utc) { const d = ndayEt(it.time_utc); if (d) return d; }
  return it && typeof it.day_et === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.day_et) ? it.day_et : "";
}
// 날짜와 오늘(둘 다 뉴욕 날짜) → { day: "12/18(금)", ago: "5일 전" }
function ndayLabel(d, today) {
  if (!d) return { day: "날짜 미확인", ago: "" };
  const a = Date.parse(d + "T00:00:00Z"), b = Date.parse(today + "T00:00:00Z"), n = Math.round((b - a) / 86400000);
  return { day: d.slice(5).replace("-", "/") + "(" + "일월화수목금토"[new Date(a).getUTCDay()] + ")", ago: isNaN(n) || n < 0 ? "" : n === 0 ? "오늘" : n === 1 ? "어제" : n + "일 전" };
}
// 화면 순서의 날짜들 → 이어진 묶음 [{ d, from, n, again }]. again = 같은 날짜가 앞에 이미 나왔음
function ndayRuns(days) {
  const out = [], seen = new Set();
  (days || []).forEach((d, i) => { const l = out[out.length - 1]; if (l && l.d === d) { l.n++; return; } out.push({ d, from: i, n: 1, again: seen.has(d) }); seen.add(d); });
  return out;
}
if (typeof module !== "undefined") module.exports = { ndayEt, ndayOf, ndayLabel, ndayRuns };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("newsBody"); if (!box || typeof NW === "undefined") return;
  const css = document.createElement("style"); css.id = "newsDayStyle";
  css.textContent = [
    "#newsBody .nday{list-style:none;grid-column:1/-1;position:sticky;top:0;z-index:5;background:var(--bg);margin:0;padding:0}",
    "#newsBody .nday button{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:4px 14px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}",
    "#newsBody .nday button:focus-visible{outline:2px solid var(--ma20);outline-offset:-2px}",
    "#newsBody .nday b{font-weight:600}#newsBody .nday span{color:var(--soft);font-size:12.5px}#newsBody .nday i{margin-left:auto;font-style:normal;color:var(--soft)}",
    "html body #newsBody .nlist .nitem.ndoff{display:none}"
  ].join("\n");
  document.head.appendChild(css);
  const shut = new Set();   // 접은 날짜
  const make = (tag, text) => { const x = document.createElement(tag); x.textContent = text; return x; };

  // 머리 하나와 그 아래 기사들에 접힘을 맞춘다
  function setFold(head) {
    const off = shut.has(head.dataset.nday), go = head.querySelector("button");
    go.setAttribute("aria-expanded", String(!off)); go.querySelector("i").textContent = off ? "▾" : "▴";
    for (let x = head.nextElementSibling; x && !x.classList.contains("nday"); x = x.nextElementSibling) x.classList.toggle("ndoff", off);
  }
  function paint() {
    const ul = box.querySelector(".nlist"); if (!ul || ul.querySelector(".nday") || !NW.data) return;
    // 줄 → 기사: news.js 의 newsRow 가 쓰는 글자(번역이 있으면 번역, 없으면 원문)와 주소로 찾는다
    const key = (t, u) => t + "\n" + u, map = new Map();
    NW.data.items.forEach(it => { const k = key(it.ko || it.title, newsUrl(it.url)); if (!map.has(k)) map.set(k, it); });
    const rows = [...ul.querySelectorAll(".nitem")];
    const runs = ndayRuns(rows.map(li => { const t = li.querySelector(".ntitle"); return ndayOf(map.get(key(t.textContent, t.getAttribute("href") || ""))); }));
    const today = ndayEt(Date.now()), more = !!document.getElementById("newsMore");
    runs.forEach((r, i) => {
      const li = document.createElement("li"), go = document.createElement("button"), w = ndayLabel(r.d, today);
      li.className = "nday"; li.dataset.nday = r.d; go.type = "button";
      go.appendChild(make("b", w.day));
      // 마지막 묶음은 "더 보기"에 같은 날짜가 더 있을 수 있어 "보이는 N건"이라고 적는다
      go.appendChild(make("span", [w.ago, (more && i === runs.length - 1 ? "보이는 " : "") + r.n + "건", r.again ? "이어서" : ""].filter(Boolean).join(" · ")));
      const mark = make("i", ""); mark.setAttribute("aria-hidden", "true"); go.appendChild(mark);
      li.appendChild(go); ul.insertBefore(li, rows[r.from]); setFold(li);
    });
    const p = make("p", "날짜 묶음은 미국(뉴욕) 날짜 기준이라 기사 줄의 한국시간과 하루 다를 수 있습니다. 날짜를 누르면 그날 기사가 접힙니다."); p.className = "foot"; p.id = "ndayNote";
    ul.before(p);
  }
  box.addEventListener("click", e => {
    const go = e.target.closest(".nday button"); if (!go) return;
    const head = go.parentNode, d = head.dataset.nday;
    if (shut.has(d)) shut.delete(d); else shut.add(d);
    box.querySelectorAll(".nday").forEach(h => { if (h.dataset.nday === d) setFold(h); });
    // 맨 위에 붙은 채로 접으면 아래 글이 확 올라온다 → 그 머리의 제자리로 맞춘다
    head.style.position = "static"; const y = head.getBoundingClientRect().top; head.style.position = "";
    if (y < 0) scrollBy({ top: y, behavior: "instant" });
  });
  new MutationObserver(paint).observe(box, { childList: true });   // 목록 안(ul)에 넣는 머리는 다시 부르지 않는다. 안내 줄을 넣은 한 번은 머리가 이미 있어 바로 끝난다
  paint();
})();
