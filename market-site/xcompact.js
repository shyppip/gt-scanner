// xcompact.js — 시장 탐색 탭 종목 목록 "넓게 · 촘촘하게" 보기 (2026-12-23, 개발 작업). 뉴스 탭 newscompact.js 의 짝.
// 종목 한 칸이 휴대폰에서 170px 쯤이라 30개를 훑으려면 화면을 여섯 번 넘게 내려야 했다. "촘촘하게"는 종목마다 두 줄(티커·이름·종가·전일 대비 / 시가총액·5일·21일·거래량 배수)만 보인다.
// 접힌 줄을 누르면 그 종목만 예전 칸 그대로(섹터·지수·기업 정보·차트 열기·관심종목에 추가) 펼쳐진다. 내용·순서·거르기는 그대로이고 가리기만 한다.
// explore.js 가 #xList 의 줄을 바꿀 때마다(거르기·정렬·더 보기·시세 요약이 늦게 옴) MutationObserver 로 다시 붙인다 — explore.js 는 고치지 않는다.
// 고른 보기는 localStorage "explore-view"("tight" | "wide")에만 남는다. 처음은 "넓게"(예전 모습). 글자는 textContent 로만 넣는다. 값은 data/market_snapshot.json 의 저장된 종가 기준(실시간 아님).
const XCP_KEY = "explore-view";
// 저장된 글자 → 보기. 모르는 값은 "wide"
function xcpView(raw) { return raw === "tight" ? "tight" : "wide"; }
// 등락률 → 글자. 값이 없으면 "–"
function xcpPct(v) { return typeof v !== "number" || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + "%"; }
// 둘째 줄: 시가총액(ETF 는 운용자산) · 5일 · 21일 · 거래량 배수. 거래대금·거래량으로 줄 세웠으면 시가총액 자리에 거래대금. 없는 값은 뺀다
function xcpSub(o) {
  const r = o.row, out = [], usd = t => String(t).replace(/ 달러$/, "");   // 휴대폰에서 한 줄에 들어가게 "달러"를 뺀다(목록 위에 "금액은 달러"로 적음)
  if (r && o.useDv && o.dv) out.push("거래대금 " + usd(o.dv)); else if (o.cap) out.push((o.etf ? "운용 " : "시총 ") + usd(o.cap));
  if (r && typeof r.r5 === "number") out.push("5일 " + xcpPct(r.r5));
  if (r && typeof r.r21 === "number") out.push("21일 " + xcpPct(r.r21));
  if (r && typeof r.vr === "number") out.push("거래량 " + r.vr.toFixed(1) + "배");
  if (r && r.check) out.push("큰 변동이라 확인 중");
  return out.join(" · ");
}
if (typeof module !== "undefined") module.exports = { xcpView, xcpPct, xcpSub };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("xList"); if (!box || typeof X === "undefined") return;
  const css = document.createElement("style"); css.id = "exploreCompactStyle";
  css.textContent = [
    "#xcpBar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12.5px;color:var(--muted)}",
    "#xcpBar[hidden]{display:none}#xcpBar button{min-height:40px}",
    "#xList .xcpline,#xList .xcpgo{display:none}",
    "html body #xList.xcp{gap:6px}",
    "html body #xList.xcp>.xitem{position:relative;contain-intrinsic-size:auto 58px}",
    "html body #xList.xcp>.xitem:not(.open)>.xhead,html body #xList.xcp>.xitem:not(.open)>.xacts{display:none}",
    "html body #xList.xcp>.xitem.open>.xhead{padding-right:52px}",
    "html body #xList.xcp>.xitem:not(.open)>.xcpline{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:baseline;padding:9px 46px 9px 12px}",
    "#xList .xcpn{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--soft)}#xList .xcpn b{font-size:15px;font-weight:600;color:var(--ink);margin-right:6px}",
    "#xList .xcpp{white-space:nowrap;font-size:13.5px;text-align:right}#xList .xcpp b{font-weight:600;margin-left:6px}",
    "#xList .xcps{grid-column:1/-1;font-family:var(--body);font-variant-numeric:tabular-nums;font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}",
    "html body #xList.xcp .xcpgo{display:flex;align-items:center;justify-content:center;position:absolute;top:4px;right:2px;width:44px;height:44px;padding:0;border:0;background:none;color:var(--soft);font-size:16px;cursor:pointer}",
    "html body #xList.xcp>.xitem:not(.open)>.xcpgo{inset:0;width:auto;height:auto;justify-content:flex-end;padding-right:16px}",   // 접힌 줄은 줄 전체가 버튼
    "html body #xList.xcp .xcpgo:focus-visible{outline:2px solid var(--ma20);outline-offset:-2px;border-radius:14px}"
  ].join("\n");
  document.head.appendChild(css);

  let view = "wide"; try { view = xcpView(localStorage.getItem(XCP_KEY)); } catch (e) { /* 저장소를 못 쓰면 넓게 */ }
  const open = new Set();   // 펼친 종목(티커). 다시 그려도 펼친 채로 두려고 기억한다. 저장하지 않는다
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const bar = mk("div"); bar.id = "xcpBar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "종목 목록 보기 방식");
  bar.appendChild(mk("span", "", "보기"));
  [["wide", "넓게"], ["tight", "촘촘하게"]].forEach(([k, w]) => { const b = mk("button", "tog", w); b.type = "button"; b.dataset.xcp = k; bar.appendChild(b); });
  const note = mk("span", "xcpnote"); bar.appendChild(note);
  box.before(bar);

  function setRow(li) {
    const go = li.querySelector(".xcpgo"), s = li.dataset.xsym, on = open.has(s);
    li.classList.toggle("open", on); go.textContent = on ? "▴" : "▾"; go.setAttribute("aria-expanded", String(on));
    const l = li.querySelector(".xcpline"); go.setAttribute("aria-label", (on ? s : [...l.children].map(x => x.textContent).join(", ")) + (on ? " — 줄이기" : " — 자세히 보기"));
  }
  function line(li, x, r) {
    let l = li.querySelector(".xcpline");
    if (!l) { l = mk("div", "xcpline"); li.appendChild(l); const go = mk("button", "xcpgo"); go.type = "button"; li.appendChild(go); }
    l.textContent = "";
    const n = mk("span", "xcpn"); n.appendChild(mk("b", "", x.sym)); n.appendChild(document.createTextNode(x.name || "")); l.appendChild(n);
    const p = mk("span", "xcpp num", r ? "$" + r.c.toFixed(2) : "시세 요약 없음");
    if (r) p.appendChild(mk("b", r.chg > 0 ? "up" : r.chg < 0 ? "down" : "", xcpPct(r.chg)));
    l.appendChild(p);
    const cap = typeof x.cap_b === "number" ? capText(x.cap_b) : "";
    l.appendChild(mk("span", "xcps", xcpSub({ row: r, cap, etf: isEtf(x), useDv: /^(dv|v)-/.test(X.sort), dv: r && r.dv_m != null ? snapDv(r.dv_m) : "" })));
  }
  function paint() {
    const tight = view === "tight", rows = [...box.children].filter(li => li.dataset && li.dataset.xsym);
    box.classList.toggle("xcp", tight); bar.hidden = !rows.length;
    bar.querySelectorAll("button").forEach(b => { const on = b.dataset.xcp === view; b.className = "tog" + (on ? " on" : ""); b.setAttribute("aria-pressed", String(on)); });
    const ok = X.snapState === "ok" && X.snap;
    note.textContent = tight && ok ? X.snap.as_of.slice(5).replace("-", "/") + " 종가 기준 · 금액은 달러 · 실시간 아님 (시가총액 기준일은 줄을 펼치면 보임)" : "";
    if (!tight || !X.data) return;
    const by = new Map(X.data.items.map(x => [x.sym, x]));
    rows.forEach(li => { const x = by.get(li.dataset.xsym); if (!x) return; line(li, x, ok ? X.snap.items[x.sym] : null); setRow(li); });
  }
  bar.addEventListener("click", e => {
    const v = e.target.closest("button[data-xcp]"); if (!v) return;
    view = xcpView(v.dataset.xcp); try { localStorage.setItem(XCP_KEY, view); } catch (x) { /* 이번에만 */ } paint();
  });
  box.addEventListener("click", e => {
    const go = e.target.closest(".xcpgo"); if (!go) return;
    const li = go.closest(".xitem"), s = li.dataset.xsym; if (open.has(s)) open.delete(s); else open.add(s); setRow(li);
  });
  document.getElementById("xSort").addEventListener("change", paint);   // 순서가 그대로여도 둘째 줄(시총 ↔ 거래대금)을 맞춘다
  new MutationObserver(paint).observe(box, { childList: true });   // 자식만 본다: 줄 안쪽을 고치는 것은 다시 부르지 않는다
  paint();
})();
