// whatsnew.js — "새로 생긴 기능" 목록 (2027-01-02 06:10 개발 작업, 목록 9 사용성 · 로드맵 J).
// 까닭: 개발 작업이 20분마다 기능을 하나씩 더해 칸이 수백 개가 되었지만, 무엇이 새로 생겼고 어디에 있는지 화면에서 알 길이 없었다
//       (기록은 data/updates.md 에만 있음). 휴대폰으로 볼 때 새 기능을 모르고 지나치기 쉬웠다.
// 하는 일: ① 맨 위 "찾기"(quickfind.js)를 열고 아무것도 적지 않았을 때, 맨 위(즐겨찾기 다음 · "최근에 간 곳" 앞)에
//            "새로 생긴 기능" 칸을 붙인다. 최근 4개를 보이고 "N개 더 보기"로 나머지를 펼친다. 줄마다 올린 때 · 이름 · 자리 · "가 보기".
//          ② 지난번에 이 칸을 본 뒤 새 기능이 생겼으면 맨 위 "찾기" 단추에 작은 숫자(최대 "9+")를 붙인다. 칸을 보면 숫자가 사라진다.
// 자료: data/whatsnew.json(개발 작업이 손으로 적는 목록 — 시세 값은 없음). 본 때는 이 기기 localStorage "whatsnew-seen" 에만 남는다.
// "가 보기": go 가 "qf:<찾기 칸 id>" 면 quickfind.js 의 window.qfGo 로 그 칸에 간다. "co" 는 지금 종목, "co:<티커>" 는 그 종목의 기업 정보(openCompany).
//   그 칸이 찾기 목록에 없거나(이름이 바뀜) 함수가 없으면 단추를 만들지 않고 자리 설명만 보인다.
// quickfind.js 는 고치지 않는다 — #qfOut 이 다시 그려질 때(MutationObserver) 붙인다. 글자는 textContent 로만 넣는다. 커넥터 · db 는 쓰지 않는다.
// index.html 에서 sumcopy.js 다음(맨 끝)에 둔다. wnwParse · wnwUnseen · wnwBadge · wnwGoOf · wnwWhen 은 node 로 테스트할 수 있다.
const WNW_KEY = "whatsnew-seen", WNW_SHOW = 4, WNW_MAX = 40;
const WNW_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

/* j: whatsnew.json → [{d, t, where, go}] 올린 때 늦은 순(같으면 파일 순서). d 형식이 틀리거나 이름이 없는 줄은 뺀다. 최대 WNW_MAX 개 */
function wnwParse(j) {
  const L = j && Array.isArray(j.items) ? j.items : [];
  return L.map((x, i) => ({ x, i })).filter(o => o.x && typeof o.x.d === "string" && WNW_RE.test(o.x.d) && typeof o.x.t === "string" && o.x.t.trim())
    .map(o => ({ d: o.x.d, t: o.x.t.trim(), where: typeof o.x.where === "string" ? o.x.where.trim() : "", go: typeof o.x.go === "string" ? o.x.go.trim() : "", i: o.i }))
    .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.i - b.i)).slice(0, WNW_MAX).map(o => ({ d: o.d, t: o.t, where: o.where, go: o.go }));
}
/* seen: 지난번 본 가장 늦은 d(없거나 형식이 틀리면 모두 새 것) → 그보다 늦게 올린 수 */
function wnwUnseen(items, seen) {
  const s = typeof seen === "string" && WNW_RE.test(seen) ? seen : "";
  return (Array.isArray(items) ? items : []).filter(x => x && x.d > s).length;
}
/* 단추에 붙일 글자: 0 이하 · 숫자 아님 → "" · 1~9 → "1"~"9" · 10 이상 → "9+" */
function wnwBadge(n) { const k = Math.floor(Number(n)); return !(k > 0) ? "" : k > 9 ? "9+" : String(k); }
/* go 글 → {k:"qf", id} | {k:"co", sym|null} | null. qfIds 를 주면 그 안에 있는 id 만 */
function wnwGoOf(go, qfIds) {
  const g = typeof go === "string" ? go.trim() : "";
  if (g.startsWith("qf:")) { const id = g.slice(3); if (!id) return null; if (qfIds && !qfIds.includes(id)) return null; return { k: "qf", id }; }
  if (g === "co") return { k: "co", sym: null };
  if (/^co:[A-Z][A-Z0-9.\-]{0,9}$/.test(g)) return { k: "co", sym: g.slice(3) };
  return null;
}
/* "2027-01-02 05:51" → "1/2 05:51"(today 가 같은 날이면 "오늘 05:51") */
function wnwWhen(d, today) {
  if (typeof d !== "string" || !WNW_RE.test(d)) return "";
  if (typeof today === "string" && d.slice(0, 10) === today) return "오늘 " + d.slice(11);
  return Number(d.slice(5, 7)) + "/" + Number(d.slice(8, 10)) + " " + d.slice(11);
}
if (typeof module !== "undefined") module.exports = { WNW_KEY, WNW_SHOW, WNW_MAX, wnwParse, wnwUnseen, wnwBadge, wnwGoOf, wnwWhen };

if (typeof document !== "undefined") (function () {
  const $id = id => document.getElementById(id);
  const mk = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (to) to.appendChild(x); return x; };
  const st = document.createElement("style"); st.id = "wnwStyle";
  st.textContent = ".wnwdot{display:inline-block;min-width:18px;height:18px;line-height:18px;margin-left:6px;padding:0 5px;border-radius:999px;background:var(--ma5);color:#0E1A2E;font-size:11px;font-weight:700;text-align:center;vertical-align:1px}.wnwdot[hidden]{display:none}"
    + "#wnwSec{margin:0 0 4px}#wnwSec li{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}"
    + ".wnwtx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}.wnwtx b{font-size:14px;font-weight:600;overflow-wrap:anywhere}.wnwtx small{font-size:12px;color:var(--muted);overflow-wrap:anywhere}"
    + ".wnwnew{color:var(--ma5);font-weight:700;margin-right:4px}.wnwgo{flex:0 0 auto;min-height:40px}#wnwSec .wnwmore{margin-top:8px;min-height:40px}#wnwSec p{margin:8px 0 0}";
  document.head.appendChild(st);

  let items = null, failed = false, seenAtOpen = null;
  const today = () => { const t = new Date(Date.now() + 9 * 3600e3); return t.toISOString().slice(0, 10); };   // 한국 날짜
  const getSeen = () => { try { return localStorage.getItem(WNW_KEY) || ""; } catch (e) { return ""; } };
  const setSeen = d => { try { localStorage.setItem(WNW_KEY, d); } catch (e) { /* 기억만 못 함 — 숫자가 다음에도 보일 뿐 */ } };
  const qfIds = () => (typeof QF_LIST !== "undefined" && Array.isArray(QF_LIST) ? QF_LIST.map(f => f.id) : null);

  // ② "찾기" 단추의 숫자
  function badge() {
    const b = document.querySelector(".top .qfopen"); if (!b) return;
    let dot = b.querySelector(".wnwdot"); if (!dot) { dot = mk(b, "span", null, "wnwdot"); dot.setAttribute("aria-hidden", "true"); }
    const n = items ? wnwUnseen(items, getSeen()) : 0, txt = wnwBadge(n);
    if (dot.textContent !== txt) dot.textContent = txt;
    dot.hidden = !txt;
    b.setAttribute("aria-label", "종목·기능 찾기" + (txt ? " · 새 기능 " + n + "개" : ""));
  }

  function go(g) {
    const shut = document.querySelector("#qfForm button"), box = $id("qfBox");
    if (g.k === "qf") { if (typeof window.qfGo === "function") window.qfGo(g.id); return; }
    const sym = g.sym || (typeof state !== "undefined" && state && state.sym) || "";
    if (box && box.open && shut) shut.click();
    if (sym && typeof openCompany === "function") { if (typeof X !== "undefined" && X) X.msg = ""; openCompany(sym); }
  }

  // ① 찾기 화면 안 칸
  function section(out) {
    const sec = document.createElement("section"); sec.id = "wnwSec"; sec.setAttribute("aria-label", "새로 생긴 기능");
    if (seenAtOpen === null) seenAtOpen = getSeen();
    const n = items ? wnwUnseen(items, seenAtOpen) : 0;
    mk(sec, "h2", "새로 생긴 기능" + (n ? " · 새 것 " + n + "개" : ""));
    if (!items) { mk(sec, "p", failed ? "새 기능 목록을 읽지 못했습니다. 다른 칸은 그대로 쓸 수 있습니다." : "새 기능 목록을 읽는 중입니다."); return sec; }
    if (!items.length) { mk(sec, "p", "아직 적힌 새 기능이 없습니다."); return sec; }
    const ids = qfIds(), ul = mk(sec, "ul"), day = today();
    items.forEach((x, i) => {
      const li = mk(ul, "li"); if (i >= WNW_SHOW) li.hidden = true;
      const tx = mk(li, "div", null, "wnwtx"), t = mk(tx, "b");
      if (x.d > (seenAtOpen || "")) mk(t, "span", "새", "wnwnew");
      t.appendChild(document.createTextNode(x.t));
      mk(tx, "small", wnwWhen(x.d, day) + (x.where ? " · " + x.where : ""));
      const g = wnwGoOf(x.go, ids);
      if (g && (g.k === "qf" ? typeof window.qfGo === "function" : typeof openCompany === "function")) {
        const b = mk(li, "button", "가 보기", "wbtn wnwgo"); b.type = "button"; b.setAttribute("aria-label", x.t + " — 가 보기"); b.addEventListener("click", () => go(g));
      }
    });
    const rest = items.length - WNW_SHOW;
    if (rest > 0) {
      const m = mk(sec, "button", rest + "개 더 보기", "wbtn wnwmore"); m.type = "button"; m.setAttribute("aria-expanded", "false");
      m.addEventListener("click", () => { const on = m.getAttribute("aria-expanded") !== "true"; [...ul.children].forEach((li, i) => { if (i >= WNW_SHOW) li.hidden = !on; }); m.setAttribute("aria-expanded", on ? "true" : "false"); m.textContent = on ? "접기" : rest + "개 더 보기"; });
    }
    mk(sec, "p", "개발 작업이 더한 기능 가운데 최근 것입니다. 값(시세)이 아니라 화면 기능 안내입니다.").className = "foot";
    if (items[0]) setSeen(items[0].d);   // 봤으니 숫자를 지운다(이번에 연 동안은 "새" 표시 유지)
    return sec;
  }
  function place() {
    const out = $id("qfOut"), inp = $id("qfIn"), box = $id("qfBox");
    if (!out || !inp || !box || !box.open) { seenAtOpen = null; return; }
    if (inp.value.trim() || $id("wnwSec")) return;
    const h = [...out.children].find(e => e.tagName === "H2" && (e.textContent === "최근에 간 곳" || (e.nextElementSibling && e.nextElementSibling.classList.contains("qfmap"))));
    if (!h) return;
    out.insertBefore(section(out), h);
    badge();
  }
  let tries = 0;
  (function hook() {
    const out = $id("qfOut"), box = $id("qfBox");
    if (!out || !box) { if (++tries < 40) setTimeout(hook, 500); return; }   // quickfind.js 가 만들 때까지(최대 20초)
    new MutationObserver(place).observe(out, { childList: true });
    new MutationObserver(() => { if (!box.open) seenAtOpen = null; else place(); }).observe(box, { attributes: true, attributeFilter: ["open"] });
    badge();
  })();
  fetch("data/whatsnew.json?t=" + Date.now()).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(j => { items = wnwParse(j); }).catch(() => { failed = true; items = null; })
    .then(() => { badge(); const s = $id("wnwSec"); if (s) { s.remove(); place(); } });
})();
