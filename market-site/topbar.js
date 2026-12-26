// topbar.js — 휴대폰에서 맨 위 세 줄(장 시간표 · 데이터 상태 · 빠진 거래일 이어 보기)을 한 줄로 모으기 (2026-12-26 개발 작업, 로드맵 J).
// 세 줄이 화면 위쪽 220px 쯤을 차지해 어느 탭을 열어도 내용이 화면 가운데부터 시작했다. 한 줄에 "장 상태 · 시세가 언제까지인지"만 남기고, 누르면 세 줄이 그대로 펼쳐진다.
// 세 줄의 내용과 셈은 바꾸지 않는다(감추기만 함). 늦은 시세는 노란 글씨로, "이어 보기" 단추는 접힌 줄에도 그대로 남는다. 받지 못한 까닭 · 붙이지 않은 종목 알림도 접힌 줄 아래에 보인다.
// 폭 820px 미만에서만 쓴다. 처음에는 접힘, 사용자가 고른 것은 이 기기에 기억("top-fold" = "1" 접힘 | "0" 펼침). 이 파일을 빼면 예전 세 줄로 돌아간다. 커넥터는 부르지 않는다("이어 보기"는 dayfill.js 의 단추를 대신 누를 뿐).
// status.js · mktclock.js 다음에 불러온다. dayfill.js 의 #dyfBar 는 나중에 생기므로 문서가 다 읽힌 뒤 지켜본다. tpbData · tpbOpenOf 는 node 로 테스트할 수 있다.
const TPB_KEY = "top-fold", TPB_WIDE = 820;
// 펼칠지: 이번에 찾아감(visit) > 사용자가 고른 것 > 처음 모습(접힘)
function tpbOpenOf(visit, saved) { return visit ? true : saved === "0"; }
// 시세 한 줄. rows = status.js 의 lagRows 결과 [{sym, last, lag}], filled = 이 화면에서 이어 붙인 종목 수 → {text, late}
function tpbData(rows, filled) {
  const L = Array.isArray(rows) ? rows.filter(r => r && typeof r.last === "string") : []; if (!L.length) return { text: "", late: false };
  const md = d => d.slice(5).replace("-", "/"), late = L.filter(r => r.lag > 0), days = L.map(r => r.last).sort(), first = days[0], end = days[days.length - 1];
  const span = first === end ? md(end) + " 종가까지" : "종목마다 " + md(first) + " ~ " + md(end) + " 종가까지", tail = filled > 0 ? " · 이어 붙인 값 포함" : "";
  if (!late.length) return { text: "시세 최신 · " + span + tail, late: false };
  const n = Math.max.apply(null, late.map(r => r.lag));
  return { text: (late.length === L.length ? "시세 " : L.length + "종목 가운데 " + late.length + "종목 ") + (late.length > 1 && late.some(r => r.lag !== n) ? "최대 " : "") + n + "거래일 늦음 · " + span + tail, late: true };
}
if (typeof module !== "undefined") module.exports = { tpbData, tpbOpenOf };

if (typeof document !== "undefined") (function () {
  const $id = i => document.getElementById(i), first = $id("mkcBtn") || $id("dsBtn"); if (!first) return;
  const root = document.documentElement; let saved = null, visit = false;
  const read = () => { try { saved = localStorage.getItem(TPB_KEY); } catch (e) { saved = null; } };
  read();
  const css = document.createElement("style");
  css.textContent = "#tpbBar{display:none}@media (max-width:" + (TPB_WIDE - 0.02) + "px){"
    + "#tpbBar{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;margin-top:-6px;border:1px solid var(--line);border-radius:12px;padding:0 8px 0 0}"
    + "#tpbBtn{flex:1 1 200px;min-width:0;display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 4px 6px 12px;font-size:13px;line-height:1.4;text-align:left}"
    + "#tpbBtn i{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--muted)}#tpbBtn i.on{background:var(--up)}#tpbBtn i.side{background:var(--ma20)}"
    + "#tpbBtn>span{flex:1 1 auto;min-width:0}#tpbBtn span span{display:block;overflow-wrap:anywhere}#tpbBtn b{font-weight:600;margin-right:6px}#tpbBtn em{font-style:normal;color:var(--soft)}#tpbData{font-size:12px;color:var(--soft)}#tpbData.late{color:var(--ma5)}#tpbBtn small{flex:0 0 auto;font-size:12px;color:var(--soft);white-space:nowrap}"
    + "#tpbGet{flex:0 0 auto;min-height:40px;padding:6px 12px;border:1px solid var(--line);border-radius:10px;font-size:13px;font-weight:600}#tpbGet:disabled{opacity:.6}#tpbGet[hidden],#tpbWarn[hidden]{display:none}"
    + "#tpbWarn{flex:1 1 100%;margin:0;padding:0 4px 8px 12px;font-size:12px;line-height:1.5;color:var(--ma5);overflow-wrap:anywhere}"
    + "html.tpbshut #mkcBtn,html.tpbshut #mkcBox,html.tpbshut #dsBtn,html.tpbshut #dsPanel,html.tpbshut #dyfBar{display:none}}";
  document.head.appendChild(css);
  const mk = (p, t, id) => { const e = document.createElement(t); if (id) e.id = id; if (p) p.appendChild(e); return e; };
  const bar = mk(null, "div", "tpbBar"), btn = mk(bar, "button", "tpbBtn"), dot = mk(btn, "i"), mid = mk(btn, "span"), l1 = mk(mid, "span"), head = mk(l1, "b"), when = mk(l1, "em"), data = mk(mid, "span", "tpbData"), arrow = mk(btn, "small"), get = mk(bar, "button", "tpbGet"), warn = mk(bar, "p", "tpbWarn");
  btn.type = get.type = "button"; dot.setAttribute("aria-hidden", "true"); get.hidden = warn.hidden = true; warn.setAttribute("role", "status");
  first.parentNode.insertBefore(bar, first);
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
  function paint() {
    const open = tpbOpenOf(visit, saved), m = $id("mkcBtn"), dyf = $id("dyfBar"), db = $id("dyfBtn"), on = dyf && !dyf.hidden && db;
    root.classList.toggle("tpbshut", !open); btn.setAttribute("aria-expanded", String(open)); put(arrow, open ? "접기 ▴" : "▾");
    if (open || !m || m.hidden) { put(head, open ? "장 시간 · 데이터 상태" : "데이터 상태"); put(when, ""); dot.className = ""; }   // 펼치면 바로 아래에 같은 말이 있으므로 되풀이하지 않는다
    else { put(head, m.querySelector("b").textContent); put(when, m.querySelector("em").textContent); dot.className = m.querySelector("i").className; }
    let d = { text: "", late: false };
    if (!open && typeof order !== "undefined" && order.length) try { d = tpbData(lagRows(order.map(s => ({ sym: s, last: lastOf(s) })), marketNow().target), typeof window.dyfBaseDay === "function" ? order.filter(s => window.dyfBaseDay(s)).length : 0); } catch (e) { d = { text: "시세 기준일을 읽지 못했습니다 — 펼쳐서 확인", late: true }; }
    put(data, d.text); data.className = d.late ? "late" : "";
    const g = !open && on && db.dataset.do === "get"; hide(get, !g); if (g) { put(get, db.textContent); if (get.disabled !== db.disabled) get.disabled = db.disabled; }
    const w = !open && on ? dyf.querySelector("small.bad") : null, t = w ? w.textContent.trim() : ""; put(warn, t); hide(warn, !t);
  }
  const safe = () => { try { paint(); } catch (e) { root.classList.remove("tpbshut"); bar.hidden = true; bar.style.display = "none"; } };   // 예상 밖이면 예전 세 줄로
  btn.addEventListener("click", () => { const v = tpbOpenOf(visit, saved) ? "1" : "0"; visit = false; saved = v; try { localStorage.setItem(TPB_KEY, v); } catch (e) { /* 이번에만 */ } safe(); });
  get.addEventListener("click", () => { const b = $id("dyfBtn"); if (b) b.click(); });
  window.tpbReveal = () => { if (!tpbOpenOf(visit, saved)) { visit = true; safe(); } };   // quickfind.js 가 감춰진 세 줄로 갈 때 이번에만 펼친다(기억하지 않음)
  const seen = new Set(), mo = new MutationObserver(safe);
  const watch = () => { ["mkcBtn", "dsBtn", "dyfBar"].forEach(i => { const e = $id(i); if (e && !seen.has(i)) { seen.add(i); mo.observe(e, { childList: true, subtree: true, characterData: true, attributes: true }); } }); safe(); };
  document.addEventListener("books-ready", () => setTimeout(watch, 0)); document.addEventListener("DOMContentLoaded", watch); addEventListener("load", watch);
  addEventListener("storage", e => { if (e.key === TPB_KEY || e.key === null) { read(); visit = false; safe(); } });   // 다른 창에서 바꿨을 때. 백업에서 되살린 값은 화면을 다시 열면 보인다
  watch();
})();
