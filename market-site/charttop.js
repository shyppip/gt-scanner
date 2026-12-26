// charttop.js — 휴대폰 차트 탭에서 종목 이름 위의 알림 두 문단(시세 늦음 · 가격 기준)을 종목 이름 바로 아래 한 줄로 모으고, "기업 정보 보기"를 이름 오른쪽으로 옮기기 (2026-12-26 개발 작업, 로드맵 J).
// 두 문단이 100px 넘게 차지하면서 어느 종목의 이야기인지도 이름보다 먼저 나왔다. 한 줄에 "언제까지의 시세 · 며칠 늦음 · 분할 반영 여부"만 남기고, 누르면 두 문단의 글이 그대로 나온다.
// 셈과 글은 바꾸지 않는다: 늦은 날 수는 status.js 의 tradingDaysBetween, 분할은 app.js 의 splitInfoOf 가 #splitNote 에 적어 둔 종류(class)를 읽는다. 원래 두 문단(#lagNote · #splitNote)은 감추기만 하고 계속 갱신된다.
// 폭 820px 미만에서만 쓴다. 처음에는 접힘, 고른 것은 이 기기에 기억("chart-top-fold" = "1" 접힘 | "0" 펼침). 이 파일을 빼거나 셈이 실패하면 예전 두 문단으로 돌아간다. 커넥터는 부르지 않는다.
// status.js · dayfill.js 다음에 불러온다. cbsLine 은 node 로 테스트할 수 있다.
const CBS_KEY = "chart-top-fold";
// last = 화면이 쓰는 마지막 종가 날, lag = 최신 확정 거래일보다 늦은 거래일 수, kind = splitInfoOf 의 종류, base = 이어 붙였으면 저장본 마지막 날 → [{t, warn}]
function cbsLine(last, lag, kind, base) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last || "")) return [];
  const md = d => d.slice(5).replace("-", "/"), P = [{ t: md(last) + " 종가까지", warn: false }];
  if (lag > 0) P.push({ t: lag + "거래일 늦음", warn: true });
  if (base) P.push({ t: md(base) + " 뒤는 이어 붙인 값", warn: false });
  if (kind === "split") P.push({ t: "분할 반영됨", warn: false });
  else if (kind === "none") P.push({ t: "분할 없음", warn: false });
  else P.push({ t: "분할 확인 안 됨", warn: true });   // 종류를 읽지 못했을 때도 "없음"이라고 하지 않는다
  return P;
}
if (typeof module !== "undefined") module.exports = { cbsLine };

if (typeof document !== "undefined") (function () {
  const $id = i => document.getElementById(i), who = $id("who"), co = $id("coBtn"), lagP = $id("lagNote"), spP = $id("splitNote"); if (!who || !co || !lagP || !spP) return;
  const hero = who.parentNode, root = document.documentElement; let open = false;
  const read = () => { try { open = localStorage.getItem(CBS_KEY) === "0"; } catch (e) { open = false; } };
  read();
  const css = document.createElement("style");
  css.textContent = "#cbsBtn,#cbsBox{display:none}@media (max-width:819.98px){html.cbson #lagNote,html.cbson #splitNote{display:none}"
    + "html.cbson #view-chart .hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;align-items:center}html.cbson .hero .who{grid-column:1;color:var(--ink);font-weight:600;overflow-wrap:anywhere}html.cbson .hero #coBtn{grid-column:2;grid-row:1/3;align-self:center;margin:0}"
    + "html.cbson #cbsBtn{grid-column:1;display:block;min-height:40px;padding:4px 0;font-size:12px;line-height:1.5;text-align:left;color:var(--soft);overflow-wrap:anywhere}#cbsBtn b{font-weight:400;color:var(--ma5)}#cbsBtn i{font-style:normal}#cbsBtn b,#cbsBtn span,#cbsBtn i{white-space:nowrap}"
    + "html.cbson #cbsBox:not([hidden]){grid-column:1/-1;display:flex;flex-direction:column;gap:6px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:4px}#cbsBox p{margin:0;font-size:12.5px;line-height:1.55;color:var(--soft);overflow-wrap:anywhere}#cbsBox p.cbsw{color:var(--ma5)}}";
  document.head.appendChild(css);
  const btn = document.createElement("button"), box = document.createElement("div"); btn.type = "button"; btn.id = "cbsBtn"; box.id = "cbsBox"; box.hidden = true; btn.setAttribute("aria-controls", "cbsBox");
  who.after(btn); co.after(box);
  let key = "";
  function paint() {
    const s = typeof state !== "undefined" ? state.sym : "", ready = s && typeof books !== "undefined" && books[s];
    if (!ready) { root.classList.remove("cbson"); return; }
    const last = lastOf(s), lag = tradingDaysBetween(last, marketNow().target), kind = ["split", "none", "unchecked"].find(k => spP.classList.contains(k)) || "", base = typeof window.dyfBaseDay === "function" ? window.dyfBaseDay(s) : null;
    const P = cbsLine(last, lag, kind, base); if (!P.length) { root.classList.remove("cbson"); return; }
    const k = JSON.stringify([s, P, open, lagP.textContent, spP.textContent]); root.classList.add("cbson"); if (k === key) return; key = k;
    btn.textContent = ""; P.forEach((p, i) => { if (i) btn.appendChild(document.createTextNode(" · ")); const e = document.createElement(p.warn ? "b" : "span"); e.textContent = p.t; btn.appendChild(e); });
    const a = document.createElement("i"); a.textContent = open ? " ▴" : " ▾"; a.setAttribute("aria-hidden", "true"); btn.appendChild(a); btn.setAttribute("aria-expanded", String(open));
    box.hidden = !open; box.textContent = "";
    [[lagP.textContent.trim(), lag > 0], [spP.classList.contains("split") ? spP.textContent.replace(/^분할 반영됨/, "분할 반영됨 — ").trim() : spP.textContent.trim(), kind !== "split" && kind !== "none"]].forEach(([t, w]) => { if (!t) return; const p = document.createElement("p"); p.textContent = t; if (w) p.className = "cbsw"; box.appendChild(p); });
  }
  const safe = () => { try { paint(); } catch (e) { root.classList.remove("cbson"); } };   // 예상 밖이면 예전 두 문단으로
  btn.addEventListener("click", () => { open = !open; try { localStorage.setItem(CBS_KEY, open ? "0" : "1"); } catch (e) { /* 이번에만 */ } safe(); });
  const mo = new MutationObserver(safe); [who, lagP, spP].forEach(e => mo.observe(e, { childList: true, characterData: true, subtree: true, attributes: true }));
  document.addEventListener("books-ready", () => setTimeout(safe, 0));
  addEventListener("storage", e => { if (e.key === CBS_KEY || e.key === null) { read(); safe(); } });
  safe();
})();
