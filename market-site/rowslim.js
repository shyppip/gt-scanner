// rowslim.js — 휴대폰 비교 탭에서 작은 글씨가 빽빽한 표 3개("RSI · 볼린저 밴드" · "수익과 흔들림" · "MACD · 신호선")를 한 종목 한 줄로 줄이고, 줄을 누르면 그 종목의 나머지 값을 표 폭 그대로 펼쳐 보이기 (2026-12-26 개발 작업, 로드맵 J)
// 셈과 표는 바꾸지 않는다: zonecmp.js · rkrcmp.js · macdcmp.js 가 그린 칸의 작은 글씨(small)를 CSS 로 감추고, 펼친 줄에는 그 칸들의 글과 설명(title, 휴대폰에서는 볼 길이 없던 것)을 그대로 옮긴다.
// 지킬 것: 노란 글씨 등 주의가 필요한 작은 글씨(RSM_TABLES 의 keep)는 줄인 모습에서도 감추지 않는다(고정 규칙 7-10 · 10절).
// 폭 600px 미만(휴대폰)에서만 쓴다. 그보다 넓으면 작은 글씨가 넉넉히 들어가 예전 표 그대로다. "한 줄로 | 모두 보기"는 세 표가 같이 바뀌고 이 기기에 기억("cmp-row-slim" = "1" 한 줄로 | "0" 모두 보기, 처음은 한 줄로). 펼친 종목은 기억하지 않는다.
// 2026-12-29 11:50 개발 작업: "더 보기 ▾" 단추가 종목 칸(61px · 360px 56px)보다 12px 넓어 옆 RSI 칸으로 삐져나가던 것 — 왼쪽 여백을 clamp(0, 칸 폭 − 4.2em, 29px)로 줄여 칸 안에 들어오게(넉넉하면 예전처럼 티커 글자 줄에 맞춤, 글자 크기를 키워도 em 이라 함께 맞춰짐).
// 이 파일을 빼거나 실패하면 예전 표 그대로다. 커넥터는 부르지 않는다. rsmSpans · rsmLabel 은 node 로 테스트할 수 있다.
const RSM_KEY = "cmp-row-slim", RSM_TABLES = [
  ["cmpZonTable", "cmpZonWrap", ["td.zncon small.znczone", "td small.zncpart"]],
  ["cmpRkrTable", "cmpRkrWrap", ["td small.rkcedge:not(.rkcbt)", "th small.rkcpart"]],
  ["cmpMcxTable", "cmpMcxWrap", ["td small.mccpart", "td small.mccnew", "th small.mccpart"]]];
// 칸마다 차지하는 열 수 → 그 칸이 시작하는 머리글 번호 (합쳐진 칸이 있어도 머리글과 짝이 맞게)
function rsmSpans(spans) { let at = 0; return spans.map(n => { const s = at; at += n > 0 ? n : 1; return s; }); }
// 머리글 두 줄 → 펼친 줄의 이름. 정렬 표시(▲▼)는 뺀다
function rsmLabel(main, sub) { const m = String(main || "").replace(/\s*[▲▼]\s*$/, "").trim(), s = String(sub || "").replace(/\s+/g, " ").trim(); return s ? m + " (" + s + ")" : m; }
if (typeof module !== "undefined") module.exports = { RSM_TABLES, rsmSpans, rsmLabel };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const $id = i => document.getElementById(i), root = document.documentElement, mk = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
  const clean = s => String(s || "").replace(/\s+/g, " ").trim(), opened = {}; let slim = true;
  const read = () => { try { slim = localStorage.getItem(RSM_KEY) !== "0"; } catch (e) { slim = true; } };
  read();
  const on = (sel, all) => RSM_TABLES.map(t => "html.rsmon #" + t[0] + " " + sel).join(","), keep = RSM_TABLES.map(t => t[2].map(k => "html.rsmon #" + t[0] + " tbody " + k).join(",")).join(",");
  const css = mk("style");
  css.textContent = ".rsmseg,.rsmgo,.rsmrow{display:none!important}@media (max-width:599.98px){.rsmseg{display:flex!important;align-self:flex-start}.rsmseg button{min-height:40px}"
    + "#cmpRkrTable thead th:nth-child(3){width:17%}#cmpRkrTable thead th:last-child{width:25%}"
    + on("tbody td small") + "," + on("tbody th small") + "," + on("thead small") + "{display:none}" + keep + "{display:block}" + on("tbody th small") + "{padding-bottom:1px}"
    + on("tbody td") + "{cursor:pointer;-webkit-tap-highlight-color:transparent}" + on("tbody td.num") + "{font-size:13.5px}"
    + on("tbody th .go") + "{min-height:0;padding-top:8px;padding-bottom:1px}"
    + "html.rsmon .rsmgo{display:block!important;min-height:22px;padding:0 0 6px clamp(0px,calc(100% - 4.2em),29px);font-size:11px;line-height:1.4;font-weight:400;color:var(--soft);text-align:left;white-space:nowrap}"
    + "html.rsmon .rsmrow{display:table-row!important}html.rsmon tr.rsmopen>*{border-bottom-color:transparent!important}"
    + on("tr.rsmrow td") + "{padding:0 12px 12px;white-space:normal;text-align:left;cursor:auto;font-family:var(--body)}"
    + ".rsmrow dl{margin:0;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);display:flex;flex-direction:column;gap:9px}.rsmrow dl>div{display:flex;flex-direction:column;gap:1px}"
    + ".rsmrow dt{font-size:12px;line-height:1.5;color:var(--soft)}.rsmrow dd{margin:0;font-size:13.5px;line-height:1.5;color:var(--ink);white-space:normal;word-break:keep-all;overflow-wrap:anywhere}.rsmrow dd.rsmt{font-size:12px;color:var(--muted)}.rsmrow dd b{font-weight:600}.rsmrow dd b.rsmw{font-weight:400;color:var(--ma5)}"
    + "@media (max-width:379.98px){html.rsmon .rsmgo{padding-left:clamp(0px,calc(100% - 4.2em),22px)}}}";
  document.head.appendChild(css);

  // 칸 하나 → {v 큰 글씨, s [{t 작은 글씨, w 주의 색인지}], n 설명}
  function cellOf(td, keeps) {
    const S = [...td.querySelectorAll("small")], c = td.cloneNode(true); c.querySelectorAll("small").forEach(x => x.remove());
    return { v: clean(c.textContent), s: S.map(x => ({ t: clean(x.textContent), w: keeps.some(k => x.matches(k)) || x.classList.contains("rkcedge") })).filter(x => x.t), n: clean(td.title) };
  }
  function detail(tr, t, keeps) {
    const heads = [...t.tHead.rows[0].cells].map(h => rsmLabel((h.querySelector("span") || h).textContent, (h.querySelector("small") || {}).textContent)), cells = [...tr.cells], at = rsmSpans(cells.map(c => c.colSpan));
    const row = mk("tr", null, "rsmrow"), td = row.appendChild(mk("td")), dl = td.appendChild(mk("dl")); td.colSpan = heads.length;
    cells.forEach((c, i) => {
      const th = i === 0, x = cellOf(c, keeps);
      if (th) { if (!x.s.length) return; x.v = ""; }   // 종목 칸은 아래 작은 글씨(센 날 수)만
      const d = dl.appendChild(mk("div")), sub = th ? clean((t.tHead.rows[0].cells[0].querySelector("small") || {}).textContent) : ""; d.appendChild(mk("dt", th ? sub || heads[0] : c.colSpan > 1 ? heads.slice(at[i], at[i] + c.colSpan).join(" · ") : heads[at[i]]));
      const dd = d.appendChild(mk("dd")); if (x.v) dd.appendChild(mk("b", x.v));
      x.s.forEach((s, k) => { if (k || x.v) dd.appendChild(document.createTextNode(k ? " / " : " — ")); dd.appendChild(mk(s.w ? "b" : "span", s.t, s.w ? "rsmw" : "")); });
      if (x.n) d.appendChild(mk("dd", x.n, "rsmt"));
    });
    return row;
  }
  function setRow(tr, t, keeps, open) {
    const nx = tr.nextElementSibling, go = tr.querySelector(".rsmgo"), has = nx && nx.classList.contains("rsmrow");
    if (has) nx.remove(); if (open) tr.after(detail(tr, t, keeps));
    tr.classList.toggle("rsmopen", open); if (go) { go.textContent = open ? "접기 ▴" : "더 보기 ▾"; go.setAttribute("aria-expanded", String(open)); }
  }
  function seg(wrap) {
    const g = mk("div", null, "seg rsmseg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", "표 모습");
    [["한 줄로", "1"], ["모두 보기", "0"]].forEach(([t, v]) => { const b = mk("button", t); b.type = "button"; b.dataset.rsm = v; g.appendChild(b); });
    wrap.before(g); return g;
  }
  function paint() {
    root.classList.toggle("rsmon", slim);
    RSM_TABLES.forEach(([id, wid, keeps]) => {
      const t = $id(id), wrap = $id(wid); if (!t || !wrap) return;
      const p = wrap.previousElementSibling, g = p && p.classList.contains("rsmseg") ? p : seg(wrap); if (g.hidden !== wrap.hidden) g.hidden = wrap.hidden;
      g.querySelectorAll("button").forEach(b => { const v = String((b.dataset.rsm === "1") === slim); if (b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v); });
      const tb = t.tBodies[0]; if (!tb || !t.tHead || tb.dataset.rsm) return; tb.dataset.rsm = "1"; opened[id] = opened[id] || {};
      [...tb.rows].forEach(tr => { const th = tr.cells[0], sym = clean((th.querySelector(".go") || th).textContent); tr.dataset.rsmsym = sym;
        const go = mk("button", "더 보기 ▾", "rsmgo"); go.type = "button"; go.setAttribute("aria-expanded", "false"); go.setAttribute("aria-label", sym + " 나머지 값"); th.appendChild(go);
        if (opened[id][sym]) setRow(tr, t, keeps, true); });
    });
  }
  const safe = () => { try { paint(); } catch (e) { root.classList.remove("rsmon"); } };   // 예상 밖이면 예전 표로
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button[data-rsm]");
    if (b) { const y = b.getBoundingClientRect().top; slim = b.dataset.rsm === "1"; try { localStorage.setItem(RSM_KEY, slim ? "1" : "0"); } catch (x) { /* 이번에만 */ } safe(); scrollBy(0, b.getBoundingClientRect().top - y); return; }   // 위쪽 표도 함께 바뀌므로 누른 단추 자리를 지킨다
    const tr = e.target.closest && e.target.closest("tr[data-rsmsym]"); if (!tr || !slim || innerWidth >= 600 || e.target.closest("button:not(.rsmgo)")) return;
    const t = tr.closest("table"), c = RSM_TABLES.find(x => x[0] === t.id); if (!c) return; const o = !tr.classList.contains("rsmopen"); opened[c[0]][tr.dataset.rsmsym] = o; try { setRow(tr, t, c[2], o); } catch (x) { root.classList.remove("rsmon"); }
  });
  new MutationObserver(safe).observe($id("view-compare") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  addEventListener("storage", e => { if (e.key === RSM_KEY || e.key === null) { read(); safe(); } });
  safe();
})();
