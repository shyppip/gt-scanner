// xsaved.js — 시장 탐색 탭 "저장한 조건" (2026-12-23 개발 작업).
// 찾는 글자 · 섹터 · 산업 · 종류/지수 · 시가총액 · 주가 · 거래대금 · 거래량 변화 · 하루 움직임 크기 · 등락 흐름 · 테마 · 정렬을 이름 하나로 묶어 두었다가 한 번에 다시 건다.
// 새 계산·추천은 없다. 종목 수는 explore.js 의 거르기 함수를 그대로 불러 센 값이고, 종목이 아니라 "조건"만 저장하므로 시세 요약이 바뀌면 결과 종목도 바뀐다.
// 저장 위치는 이 기기의 localStorage "explore-saved" 뿐: [{name, c:{바꾼 조건만}}]. 이름·찾는 글자는 textContent 로만 넣는다.
// explore.js 의 paintExplore 가 목록을 그릴 때마다 xsvPaint() 를 부른다.
const XSV_KEY = "explore-saved", XSV_MAX = 12, XSV_NAME = 24;
const XSV_BASE = { q: "", sector: "all", ind: "all", idx: "all", band: "all", price: "all", dv: "all", vr: "all", amv: "all", flow: "all", sort: "cap-desc" };
const XSV_SNAP = ["price", "dv", "vr", "amv", "flow"];   // 시세 요약이 있어야 걸리는 조건
const xsvLists = () => ({ band: CAP_BANDS, price: PRICE_BANDS, dv: DV_MINS, vr: VR_MINS, amv: MOVE_MINS, flow: EXPLORE_FLOWS });
const xsvSorts = () => [{ id: "cap-desc", label: "시가총액 큰 순" }, { id: "cap-asc", label: "시가총액 작은 순" }, { id: "sym", label: "티커 순" }].concat(SNAP_SORTS, typeof X_FEE_SORTS !== "undefined" ? X_FEE_SORTS : []);   // 총보수 정렬(explore.js, 2026-12-27 02:50)도 저장할 수 있게
// 지금 상태(X 모양)나 저장된 글 → 처음 값과 다른 조건만 남긴 객체. 모르는 값은 버리지 않고 null 을 돌려준다(반쪽 조건을 거는 것을 막는다)
function xsvPack(s) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const o = {}, L = xsvLists();
  for (const k of Object.keys(XSV_BASE)) {
    let v = s[k]; if (v == null) continue;
    if (typeof v !== "string" || v.length > 80) return null;
    if (k === "q") v = v.trim();
    if (v === XSV_BASE[k]) continue;
    if (L[k] && !L[k].some(b => b.id === v)) return null;
    if (k === "sort" && !xsvSorts().some(b => b.id === v)) return null;
    o[k] = v;
  }
  if (s.theme != null) {
    const t = s.theme, a = t && t.industries;
    if (!Array.isArray(a) || !a.length || a.length > 60 || !a.every(x => typeof x === "string" && x && x.length <= 80)) return null;
    o.theme = { id: String(t.id || "").slice(0, 40), name: String(t.name || "").slice(0, 40), industries: a.slice() };
  }
  return o;
}
const xsvSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);   // xsvPack 이 늘 같은 순서로 만들므로 글자로 견줘도 된다
const xsvNeedSnap = c => XSV_SNAP.some(k => c[k]) || SNAP_SORTS.some(v => v.id === c.sort);
// 조건을 사람이 읽는 말로: ["정보기술", "평균의 2배 이상", …]. names = {섹터 코드: 한글}, idxNames = {지수: 이름}
function xsvWords(c, names, idxNames) {
  const L = xsvLists(), lab = (k, id) => (L[k].find(b => b.id === id) || {}).label || id, w = [];
  if (c.theme) w.push("테마 " + c.theme.name);
  if (c.sector) w.push(c.sector === "none" ? "분류 미확인" : (names && names[c.sector]) || c.sector);
  if (c.ind) w.push(c.ind);
  if (c.idx) w.push(c.idx === "etf" ? "ETF 만" : /^etf:/.test(c.idx) && typeof etfCatName === "function" && etfCatName(c.idx) ? "ETF · " + etfCatName(c.idx) : c.idx === "stock" ? "주식만" : (idxNames && idxNames[c.idx]) || c.idx);
  if (c.band) w.push("시총 " + lab("band", c.band));
  if (c.price) w.push("주가 " + lab("price", c.price));
  if (c.dv) w.push("거래대금 " + lab("dv", c.dv));
  if (c.vr) w.push("거래량 " + lab("vr", c.vr));
  if (c.amv) { const m = L.amv.find(b => b.id === c.amv); w.push(m && m.word ? m.word + " " + m.label.replace(/^\S+거래일 /, "") : "하루 움직임 " + lab("amv", c.amv)); }   // "5거래일 움직임 ±10% 이상" (2026-12-27 07:10)
  if (c.flow) w.push(lab("flow", c.flow));
  if (c.q) w.push("“" + c.q + "”");
  if (c.sort) w.push((xsvSorts().find(s => s.id === c.sort) || {}).label || c.sort);
  return w;
}
const xsvCut = s => { const a = Array.from(String(s == null ? "" : s).replace(/\s+/g, " ").trim()); return a.length > XSV_NAME ? a.slice(0, XSV_NAME - 1).join("").trim() + "…" : a.join(""); };
// 저장된 글 → 쓸 수 있는 목록. 깨진 줄·같은 조건은 뺀다
function xsvRead(text) {
  let a; try { a = JSON.parse(text); } catch (e) { return []; }
  const out = []; if (!Array.isArray(a)) return out;
  a.forEach(x => { const c = x && xsvPack(x.c), n = x && typeof x.name === "string" ? xsvCut(x.name) : "";
    if (c && n && Object.keys(c).length && out.length < XSV_MAX && !out.some(y => xsvSame(y.c, c))) out.push({ name: n, c }); });
  return out;
}
// 이 조건에 맞는 종목 수. 시세 요약이 필요한데 없으면 null. u = universe.json, items = 시세 요약의 종목별 값(없으면 null)
function xsvCount(c, u, items) {
  if (!u || (xsvNeedSnap(c) && !items)) return null;
  const s = Object.assign({}, XSV_BASE, c);
  let l = exploreFilter(u.items, s.q, s.band, "sym", s.sector, s.ind, u.sectors, s.idx, items ? { items, price: s.price, dv: s.dv, vr: s.vr, amv: s.amv } : null);
  if (c.theme) l = exploreThemeFilter(l, c.theme.industries);
  if (c.flow) l = l.filter(x => exploreFlowOk(items[x.sym], c.flow));
  return l.length;
}
if (typeof module !== "undefined") module.exports = { XSV_BASE, XSV_MAX, XSV_NAME, xsvPack, xsvSame, xsvNeedSnap, xsvWords, xsvCut, xsvRead, xsvCount };

let xsvPaint = () => {};
if (typeof document !== "undefined") (() => {
  const form = document.getElementById("xForm"), reset = document.getElementById("xReset"); if (!form || !reset) return;
  const css = document.createElement("style");
  css.textContent = "#xsvBox,#xsvSave{display:flex;flex-direction:column;gap:8px}#xsvBox[hidden],#xsvSave[hidden],#xsvSave [hidden],#xsvBox [hidden]{display:none}"
    + "#xsvBox .xsvh{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--muted)}#xsvBox .xsvh .wbtn{min-height:36px;padding:6px 12px}"
    + "#xsvBox .pick{min-height:40px;max-width:100%;text-align:left}#xsvBox .pick b{font-weight:600;overflow-wrap:anywhere;min-width:0}#xsvBox .pick span{flex:0 0 auto}#xsvBox.del .pick{border-color:var(--down);color:var(--ink)}"
    + ".xsvt{margin:0;font-size:12.5px;color:var(--soft);overflow-wrap:anywhere;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}"
    + "#xsvActs{display:flex;flex-wrap:wrap;gap:8px}#xsvActs[hidden],#xsvActs [hidden]{display:none}#xsvForm{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}"
    + "#xsvForm label{font-size:12.5px;color:var(--soft);display:flex;flex-direction:column;gap:6px}#xsvForm input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%;min-width:0;box-sizing:border-box}"
    + "#xsvForm input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}#xsvForm .row{display:flex;gap:8px}";
  document.head.appendChild(css);
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const set = (e, t) => { if (e.textContent !== t) e.textContent = t; };

  // 위: 저장한 조건 단추
  const box = mk("div", "xsvBox"), head = mk("div", "", "xsvh"), title = mk("span", "xsvTitle", "", "저장한 조건"), del = mk("button", "xsvDel", "wbtn", "지우기");
  const row = mk("div", "xsvRow", "picks"); row.setAttribute("role", "group"); row.setAttribute("aria-labelledby", "xsvTitle");
  const say = mk("p", "xsvSay", "xsvt"), sayT = mk("span"), undo = mk("button", "xsvUndo", "wbtn", "되돌리기"); say.setAttribute("role", "status"); say.append(sayT, undo);
  head.append(title, del); box.append(head, row, say); form.before(box);
  // 아래: "조건 모두 지우기" 다음에 저장 단추와 이름 칸
  const save = mk("div", "xsvSave"), open = mk("button", "xsvOpen", "wbtn", "지금 조건 저장"), f = mk("form", "xsvForm"), lab = mk("label", "", "", "이름"), inp = mk("input", "xsvName");
  const what = mk("p", "xsvWhat", "xsvt"), btns = mk("div", "", "row"), ok = mk("button", "xsvOk", "wbtn on", "저장"), no = mk("button", "xsvNo", "wbtn", "취소"), note = mk("p", "xsvNote", "xsvt");
  ok.type = "submit"; f.autocomplete = "off"; inp.type = "text"; inp.maxLength = XSV_NAME; inp.setAttribute("enterkeyhint", "done"); note.setAttribute("role", "status");
  lab.appendChild(inp); btns.append(ok, no); f.append(what, lab, btns); save.append(f, note);
  // "조건 모두 지우기"와 "지금 조건 저장"을 한 줄에 둔다 (2026-12-26)
  const acts = mk("div", "xsvActs"); acts.hidden = true; reset.before(acts); acts.append(reset, open); acts.after(save);

  let mem = null, mode = "", gone = null, msg = "", msgFor = null, naming = null, nk = "", nn = [];   // mem = 저장소를 못 쓸 때만 쓰는 목록
  const load = () => { if (mem) return mem; try { return xsvRead(localStorage.getItem(XSV_KEY)); } catch (e) { return []; } };
  const store = l => { try { localStorage.setItem(XSV_KEY, JSON.stringify(l)); mem = null; return true; } catch (e) { mem = l; return false; } };
  const items = () => (X.snapState === "ok" && X.snap ? X.snap.items : null);
  const words = c => xsvWords(c, X.data && X.data.sectors, X.data && X.data.indexes).join(" · ");
  const NOSTORE = " (이 기기의 저장소를 쓸 수 없어 화면을 닫으면 사라집니다)";

  xsvPaint = () => {
    if (!X.data) return;
    const l = load(), now = xsvPack(X), any = !!now && Object.keys(now).length > 0, at = l.findIndex(x => now && xsvSame(x.c, now)), it = items();
    if (!l.length) mode = "";
    if (msg && msgFor !== JSON.stringify(now)) { msg = ""; gone = null; }   // 조건을 바꾸면 지난 안내는 거둔다
    if (naming && !(now && xsvSame(naming, now))) naming = null;
    // 종목 수는 저장 목록이나 시세 요약이 바뀔 때만 다시 센다(글자를 칠 때마다 세지 않는다)
    const key = JSON.stringify(l) + "|" + X.snapState + "|" + X.data.items.length;
    if (key !== nk) { nk = key; nn = l.map(x => xsvCount(x.c, X.data, it)); }
    const sig = key + "|" + at + "|" + mode;
    if (row.dataset.sig !== sig) {
      row.dataset.sig = sig; row.textContent = "";
      l.forEach((x, i) => {
        const b = mk("button", "", "pick"); b.dataset.xsv = i;
        b.append(mk("b", "", "", (mode ? "✕ " : "") + x.name), mk("span", "", "num", nn[i] == null ? "–" : String(nn[i])));
        if (mode) b.setAttribute("aria-label", x.name + " 지우기"); else { b.setAttribute("aria-pressed", String(i === at)); b.setAttribute("aria-label", x.name + (nn[i] == null ? "" : ", " + nn[i] + "종목")); }
        row.appendChild(b);
      });
    }
    box.hidden = !l.length && !msg; head.hidden = row.hidden = !l.length; box.classList.toggle("del", !!mode);
    set(title, "저장한 조건 " + l.length + "개"); set(del, mode ? "끝내기" : "지우기");
    set(sayT, msg || (mode ? "지울 조건을 누르세요." : at >= 0 ? words(l[at].c) : "")); undo.hidden = !gone; say.hidden = !sayT.textContent;
    open.hidden = !any || at >= 0 || !!naming; f.hidden = !naming; if (note.dataset.at !== String(at) || !any) set(note, ""); note.hidden = !note.textContent;
    save.hidden = f.hidden && note.hidden; acts.hidden = reset.hidden && open.hidden;
  };
  const tell = t => { msg = t; msgFor = JSON.stringify(xsvPack(X)); };

  row.addEventListener("click", e => {
    const b = e.target.closest("button[data-xsv]"); if (!b) return;
    const l = load(), x = l[+b.dataset.xsv]; if (!x) { xsvPaint(); return; }
    if (mode) { gone = { x, i: +b.dataset.xsv }; l.splice(gone.i, 1); const kept = store(l); tell("“" + x.name + "” 조건을 지웠습니다." + (kept ? "" : NOSTORE)); xsvPaint(); return; }
    gone = null;
    if (b.getAttribute("aria-pressed") === "true") { msg = ""; reset.click(); X.sort = XSV_BASE.sort; document.getElementById("xSort").value = X.sort; paintExplore(); return; }   // 다시 누르면 끈다
    if (xsvNeedSnap(x.c) && !items()) { tell(X.snapState === "loading" ? "시세 요약을 읽는 중입니다. 잠시 뒤 다시 눌러 주세요." : "시세 요약을 읽지 못해 이 조건은 지금 걸 수 없습니다."); xsvPaint(); return; }
    const c = x.c, s = X.data.items;
    if ((c.sector && c.sector !== "none" && !s.some(v => v.sector === c.sector)) || (c.ind && !s.some(v => v.industry === c.ind))) { tell("“" + x.name + "”의 섹터나 산업이 지금 목록에 없어 걸 수 없습니다."); xsvPaint(); return; }
    msg = "";
    Object.assign(X, XSV_BASE, c, { theme: c.theme ? { id: c.theme.id, name: c.theme.name, industries: c.theme.industries.slice() } : null, shown: EXPLORE_PAGE, msg: "" });
    document.getElementById("xQuery").value = X.q; fillSectorPick(); fillSnapPick(); document.getElementById("xSort").value = X.sort; paintExplore();
  });
  del.addEventListener("click", () => { mode = mode ? "" : "del"; msg = ""; gone = null; xsvPaint(); });
  undo.addEventListener("click", () => { if (!gone) return; const l = load(); if (l.length < XSV_MAX && !l.some(y => xsvSame(y.c, gone.x.c))) l.splice(gone.i, 0, gone.x); store(l); tell("“" + gone.x.name + "” 조건을 되살렸습니다."); gone = null; mode = ""; xsvPaint(); });
  open.addEventListener("click", () => {
    const c = xsvPack(X), l = load(); if (!c) return;
    if (l.length >= XSV_MAX) { xsvPaint(); note.dataset.at = "-1"; note.textContent = "조건은 " + XSV_MAX + "개까지 저장합니다. 위 “저장한 조건”에서 안 쓰는 것을 지운 뒤 다시 눌러 주세요."; note.hidden = save.hidden = false; return; }
    naming = c; set(what, "저장할 조건: " + words(c)); inp.value = xsvCut(xsvWords(c, X.data.sectors, X.data.indexes).slice(0, 2).join(" · ")); xsvPaint(); inp.focus(); inp.select();
  });
  no.addEventListener("click", () => { naming = null; xsvPaint(); open.focus(); });
  f.addEventListener("submit", e => {
    e.preventDefault(); if (!naming) return;
    const name = xsvCut(inp.value); if (!name) { inp.focus(); return; }
    const l = load(), c = naming; naming = null; inp.blur();
    if (l.length < XSV_MAX && !l.some(x => xsvSame(x.c, c))) l.push({ name, c });
    const kept = store(l); xsvPaint();
    note.dataset.at = String(l.findIndex(x => xsvSame(x.c, c))); note.textContent = "저장했습니다. 이 탭 맨 위 “저장한 조건”에서 “" + name + "”을 누르면 다시 걸립니다." + (kept ? "" : NOSTORE); note.hidden = save.hidden = false;
  });
  addEventListener("storage", e => { if (e.key === XSV_KEY || e.key === null) xsvPaint(); });
  xsvPaint();
})();
