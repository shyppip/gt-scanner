// mybackup.js — 관심종목 탭 "적어 둔 값 백업 · 되살리기" 칸 (2026-12-22 개발 작업).
// 평균 단가·주식 수, 내 가격선, 세금 칸, 섞기 몫은 이 기기(localStorage)에만 있어 브라우저 자료가 지워지거나 휴대폰을 바꾸면 사라진다.
// 그 값을 글 한 덩어리로 복사해 두었다가 붙여 넣어 되살린다. 되살리기 전에 무엇이 바뀌는지 먼저 보이고, 되살린 뒤 한 번 되돌릴 수 있다.
// 되살리기 = 합치기: 글에 있는 값은 글의 것으로, 글에 없는 값은 지금 것 그대로(지우지 않는다). 가격선은 두 쪽을 합치되 종목마다 PL_MAX 개까지(지금 것 먼저).
// 관심종목 목록·메모·묶음은 저장소(db)에 있어 넣지 않는다(watch.js 의 목록 내보내기·가져오기). db·커넥터·외부로 아무것도 보내지 않는다. 글자는 textContent 로만.
// 값을 읽고 쓰는 길: avgcalc.js avcMap·avcSet, pricelines.js·mixcmp.js 는 localStorage + "storage" 이벤트, holdtax.js 는 입력칸. watchjump.js·cardfold.js 앞, holdmix.js 다음에 불러온다.
// bakRead·bakMerge·bakDiff·bakText·bakParse·bakCount·bakSig 는 node 로 테스트할 수 있다(avcClean·plClean·mxcParse 를 전역으로 둘 것).
const BAK_APP = "us-stock-chart-backup", BAK_V = 1, BAK_MAX = 200000, BAK_AT = "my-backup-at", BAK_F = { avg: "평균 단가", qty: "주식 수", buy: "더 살 가격", add: "더 살 주식 수", goal: "원하는 평균 단가" };
const bakSort = o => { const r = {}; Object.keys(o).sort().forEach(k => { r[k] = o[k]; }); return r; };
// 아무 모양의 값 → 이 화면이 쓰는 모양만 남긴다 {hold, lines, tax:{year,done,fx}, mix 또는 null}
function bakRead(j) {
  const x = j && typeof j === "object" ? j : {}, t = x.tax && typeof x.tax === "object" ? x.tax : {}, s = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const hold = bakSort(avcClean(JSON.stringify(x.hold || {}))), lines = bakSort(plClean(x.lines)), done = s(t.done, 14), mix = mxcParse(JSON.stringify(x.mix || {}));
  return { hold, lines, tax: { year: done && Number.isInteger(t.year) ? t.year : 0, done, fx: s(t.fx, 12) }, mix: mix ? bakSort(mix) : null };
}
// cur(지금)에 inc(백업 글)를 합친다 → {state, full: [선이 꽉 차 못 넣은 {sym, p}], oldYear: 지난해 확정 손익이라 뺐는지}
function bakMerge(cur, inc, year, max) {
  const hold = {}, lines = {}, full = [];
  Object.keys(Object.assign({}, cur.hold, inc.hold)).forEach(s => { hold[s] = Object.assign({}, cur.hold[s], inc.hold[s]); });
  Object.keys(Object.assign({}, cur.lines, inc.lines)).forEach(s => {
    const L = (cur.lines[s] || []).map(x => Object.assign({}, x));
    (inc.lines[s] || []).forEach(x => { const same = L.find(y => y.p === x.p); if (same) { if (x.t) same.t = x.t; } else if (L.length < max) L.push(x); else full.push({ sym: s, p: x.p }); });
    lines[s] = L;
  });
  const oldYear = !!inc.tax.done && inc.tax.year !== year, tax = { year, done: inc.tax.done && !oldYear ? inc.tax.done : cur.tax.done, fx: inc.tax.fx || cur.tax.fx };
  if (!tax.done) tax.year = 0;
  return { state: bakRead({ hold, lines, tax, mix: inc.mix ? Object.assign({}, cur.mix, inc.mix) : cur.mix }), full, oldYear };
}
// a → b 로 바뀌는 것만 글 줄로
function bakDiff(a, b) {
  const out = [], put = (name, x, y) => (x === y ? "" : name + " " + (x ? x + " → " + (y || "지움") : y + " (새로)"));
  const keys = (x, y) => Object.keys(Object.assign({}, x, y)).sort();
  keys(a.hold, b.hold).forEach(s => { const p = a.hold[s] || {}, q = b.hold[s] || {}, L = Object.keys(BAK_F).map(k => put(BAK_F[k], p[k], q[k])).filter(Boolean); if (L.length) out.push(s + ": " + L.join(", ")); });
  keys(a.lines, b.lines).forEach(s => { const p = a.lines[s] || [], q = b.lines[s] || [], nm = x => "$" + x.p + (x.t ? " " + x.t : ""), L = q.filter(x => !p.some(y => y.p === x.p)).map(x => nm(x) + " (새로)").concat(q.filter(x => p.some(y => y.p === x.p && y.t !== x.t)).map(x => nm(x) + " (이름 바뀜)")); if (L.length) out.push(s + " 가격선: " + L.join(", ")); });
  const T = [put("올해 확정 손익(만 원)", a.tax.done, b.tax.done), put("살 때 환율", a.tax.fx, b.tax.fx)].filter(Boolean); if (T.length) out.push("세금 칸: " + T.join(", "));
  if (JSON.stringify(a.mix) !== JSON.stringify(b.mix)) { const p = a.mix, q = b.mix || {}, L = p ? keys(p, q).filter(s => (p[s] || 0) !== (q[s] || 0)).map(s => s + " " + (p[s] || 0) + " → " + (q[s] || 0)) : Object.keys(q).map(s => s + " " + q[s]); out.push("섞기 몫: " + (L.length ? L.join(", ") : "그대로(0몫 표시만 더해짐)")); }
  return out;
}
function bakCount(s) { return { hold: Object.keys(s.hold).length, lines: Object.keys(s.lines).reduce((n, k) => n + s.lines[k].length, 0), tax: !!(s.tax.done || s.tax.fx), mix: !!s.mix }; }
function bakSay(c) { return [c.hold ? "단가·주식 수 " + c.hold + "종목" : "", c.lines ? "가격선 " + c.lines + "개" : "", c.tax ? "세금 칸" : "", c.mix ? "섞기 몫" : ""].filter(Boolean).join(" · "); }
// 값이 바뀌었는지 보는 짧은 표시(내용이 같으면 같다)
function bakSig(s) { const t = JSON.stringify(s); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + "-" + t.length; }
function bakText(s, kst) { return "미국 증시 차트 백업 " + kst + " (이 글 전체를 그대로 보관)\n" + JSON.stringify(Object.assign({ app: BAK_APP, v: BAK_V, at: kst }, s)); }
// 붙여 넣은 글 → {ok, state, at} 또는 {ok:false, why: "empty"|"big"|"cut"|"other"|"new"|"none"}. 앞뒤에 다른 글이 붙어 있어도 된다
function bakParse(text) {
  const t = String(text == null ? "" : text); if (!t.trim()) return { ok: false, why: "empty" }; if (t.length > BAK_MAX) return { ok: false, why: "big" };
  const mark = t.indexOf(BAK_APP), a = t.indexOf("{"), z = t.lastIndexOf("}"); if (mark < 0 || a < 0) return { ok: false, why: /백업/.test(t) && a >= 0 ? "cut" : "other" };
  let j = null; for (const u of [t.slice(a, z + 1), t.slice(a, z + 1).replace(/[\u201C\u201D]/g, "\"").replace(/[\r\n]+/g, "")]) { try { j = JSON.parse(u); break; } catch (e) { /* 다음 방법 */ } }
  if (!j) return { ok: false, why: "cut" }; if (j.app !== BAK_APP) return { ok: false, why: "other" }; if (!(j.v <= BAK_V)) return { ok: false, why: "new" };
  const state = bakRead(j), c = bakCount(state); if (!bakSay(c)) return { ok: false, why: "none" };
  return { ok: true, state, at: typeof j.at === "string" ? j.at.slice(0, 16) : "" };
}
if (typeof module !== "undefined") module.exports = { bakRead, bakMerge, bakDiff, bakCount, bakSay, bakSig, bakText, bakParse };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const view = document.getElementById("view-watch"); if (!view || typeof window.avcMap !== "function" || typeof plClean !== "function" || typeof mxcParse !== "function") return;
  const TAX = "hold-tax-v1", get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const kst = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace("T", " "), yearNow = () => +kst(Date.now()).slice(0, 4);
  const now = () => { const s = bakRead({ hold: window.avcMap(), lines: get(PL_KEY), tax: get(TAX), mix: get(MXC_KEY) }); if (s.tax.done && s.tax.year !== yearNow()) { s.tax.done = ""; s.tax.year = 0; } return s; };
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const st = document.createElement("style"), B = "#bakBox";
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + " [hidden]{display:none!important}"
    + B + " .bkh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .bkh i{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " .bkin{display:flex;flex-direction:column;gap:8px}" + B + " h3{margin:6px 0 0;font-size:13.5px;font-weight:600}" + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .bkw{color:var(--ma5)}" + B + " .bkok{color:var(--up)}" + B + " .bkf{font-size:11.5px;color:var(--muted)}"
    + B + " textarea{font-family:var(--num);font-size:16px;line-height:1.4;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:9px 10px;width:100%;min-width:0;resize:vertical;overflow-wrap:anywhere}" + B + " #bakOut{font-size:12px}" + B + " textarea::placeholder{color:var(--muted);font-family:var(--body)}" + B + " textarea:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}"
    + B + " ul{margin:0;padding-left:18px;font-size:13px;color:var(--ink);display:flex;flex-direction:column;gap:4px;overflow-wrap:anywhere}" + B + " .bkr{display:flex;flex-wrap:wrap;gap:8px}";
  document.head.appendChild(st);
  const box = document.createElement("section"); box.id = "bakBox"; box.setAttribute("aria-label", "적어 둔 값 백업과 되살리기");
  const head = el(box, "button", "bkh", "적어 둔 값 백업 · 되살리기"), arrow = el(head, "i", "", "펼치기"), sum = el(box, "p"), inn = el(box, "div", "bkin"); head.type = "button"; head.setAttribute("aria-expanded", "false"); inn.id = "bakIn"; head.setAttribute("aria-controls", "bakIn"); inn.hidden = true;
  el(inn, "h3", "", "1. 백업하기"); const out = el(inn, "textarea"); out.id = "bakOut"; out.readOnly = true; out.rows = 4; out.spellcheck = false; out.setAttribute("aria-label", "백업 글");
  const copy = el(el(inn, "div", "bkr"), "button", "wbtn on", "백업 글 복사"), said = el(inn, "p"); copy.type = "button"; copy.id = "bakCopy"; said.setAttribute("role", "status");
  el(inn, "p", "", "복사한 글을 메모장이나 나에게 보내는 카톡에 붙여 두세요. 단가와 주식 수가 그대로 들어 있으니 다른 사람에게는 보내지 마세요.");
  el(inn, "h3", "", "2. 되살리기"); const inp = el(inn, "textarea"); inp.id = "bakPaste"; inp.rows = 3; inp.spellcheck = false; inp.placeholder = "보관해 둔 백업 글을 통째로 붙여 넣으세요"; inp.setAttribute("aria-label", "되살릴 백업 글");
  const pre = el(inn, "div", "bkin"), act = el(inn, "div", "bkr"), go = el(act, "button", "wbtn on", "이대로 되살리기"), undo = el(act, "button", "wbtn", "방금 되살린 것 되돌리기"), res = el(inn, "p"); pre.setAttribute("aria-live", "polite"); go.type = undo.type = "button"; go.id = "bakGo"; undo.id = "bakUndo"; go.hidden = undo.hidden = true; res.setAttribute("role", "status");
  el(inn, "p", "bkf", "들어가는 값: 평균 단가 계산기·내 보유에 적은 값, 차트의 내 가격선, 세금 칸, 비교 탭 섞기 몫. 관심종목 목록과 메모는 저장소에 따로 남아 있어 넣지 않습니다(목록은 위 \"목록 내보내기\"). 이 글은 이 화면 안에서만 만들어지며 어디로도 보내지 않습니다.");
  let open = false, plan = null, before = null, seen = "";
  function paint() {
    const wi = document.getElementById("wiBox"), a = wi || document.getElementById("watchList"); if (a && box.previousElementSibling !== a) a.after(box);
    const s = now(), say = bakSay(bakCount(s)), sig = bakSig(s), last = get(BAK_AT), was = last && last.at > 0 ? kst(last.at).slice(5).replace("-", "/") : "";
    const key = [sig, was, last && last.sig, open].join("|"); if (key === seen) return; seen = key;
    const stale = !!say && (!was || last.sig !== sig);
    sum.className = stale ? "bkw" : ""; sum.textContent = !say ? "이 기기에 적어 둔 값이 없습니다. 백업해 둔 글이 있으면 펼쳐서 되살릴 수 있습니다."
      : say + ". " + (!was ? "아직 백업한 적이 없습니다. 이 기기에만 있어 브라우저 자료를 지우면 사라집니다." : last.sig === sig ? was + "에 백업한 뒤 바뀐 값이 없습니다." : was + "에 백업한 뒤 값이 바뀌었습니다.");
    head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; inn.hidden = !open; if (!open) return;
    const t = say ? bakText(s, kst(Date.now())) : ""; out.value = t; out.placeholder = "적어 둔 값이 없습니다"; copy.disabled = !t; check();
  }
  const WHY = { big: "글이 너무 깁니다. 백업 글만 붙여 넣어 주세요.", cut: "백업 글이 중간에 잘렸거나 글자가 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요.", other: "이 화면에서 만든 백업 글이 아닙니다.", "new": "더 새로운 화면에서 만든 백업 글이라 읽을 수 없습니다. 화면을 다시 열어 주세요.", none: "백업 글 안에 되살릴 값이 없습니다." };
  function check() {
    pre.textContent = ""; plan = null; go.hidden = true; const r = bakParse(inp.value); if (!r.ok) { if (r.why !== "empty") el(pre, "p", "bkw", WHY[r.why]); return; }
    const cur = now(), m = bakMerge(cur, r.state, yearNow(), PL_MAX), L = bakDiff(cur, m.state);
    el(pre, "p", "", (r.at ? r.at + "에 만든 백업: " : "백업: ") + bakSay(bakCount(r.state)) + ".");
    if (L.length) { el(pre, "p", "", "되살리면 이렇게 바뀝니다. 백업에 없는 값은 그대로 둡니다."); const u = el(pre, "ul"); L.forEach(x => el(u, "li", "", x)); plan = m.state; go.hidden = false; } else el(pre, "p", "bkok", "지금 값과 같아 바꿀 것이 없습니다.");
    if (m.full.length) el(pre, "p", "bkw", "가격선은 종목마다 " + PL_MAX + "개까지라 넣지 못하는 선: " + m.full.map(x => x.sym + " $" + x.p).join(", "));
    if (m.oldYear) el(pre, "p", "bkw", "백업의 확정 손익은 " + (r.state.tax.year || "다른 해") + "년 것이라 넣지 않습니다.");
  }
  // 이 화면의 값을 s 와 똑같이 만든다 → 다 저장됐는지
  function put(s) {
    const cur = window.avcMap(); Object.keys(Object.assign({}, cur, s.hold)).forEach(sym => Object.keys(BAK_F).forEach(k => { const v = (s.hold[sym] || {})[k] || ""; if (((window.avcMap()[sym] || {})[k] || "") !== v) window.avcSet(sym, k, v); }));
    document.querySelectorAll("#hsm [data-hss]").forEach(i => { i.value = (window.avcMap()[i.dataset.hss] || {})[i.dataset.hsf] || ""; });   // 펼쳐 둔 "보유 적기" 칸도 맞춘다
    const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return; } window.dispatchEvent(new StorageEvent("storage", { key: k })); };
    set(PL_KEY, s.lines); set(MXC_KEY, s.mix);
    const T = ["done", "fx"].map(k => [k, document.querySelector('#htx [data-htx="' + k + '"]')]);
    if (T.every(x => x[1])) T.forEach(([k, i]) => { if (i.value !== s.tax[k]) { i.value = s.tax[k]; i.dispatchEvent(new Event("input", { bubbles: true })); } }); else set(TAX, { year: yearNow(), done: s.tax.done, fx: s.tax.fx });
    try { if (typeof renderWatch === "function") renderWatch(); } catch (e) { /* 값은 이미 들어갔다 */ }
    return bakSig(now()) === bakSig(s);
  }
  const tell = (p, ok, t) => { p.className = ok ? "bkok" : "bkw"; p.textContent = t; };
  head.addEventListener("click", () => { open = !open; if (!open) { said.textContent = ""; res.textContent = ""; } paint(); });
  inp.addEventListener("input", () => { res.textContent = ""; check(); });
  go.addEventListener("click", () => { if (!plan) return; const s = plan, old = now(), ok = put(s); before = old; undo.hidden = false; inp.value = ""; seen = ""; paint(); check(); tell(res, ok, ok ? "되살렸습니다. 잘못 넣었으면 화면을 닫기 전에 되돌릴 수 있습니다." : "일부 값을 이 기기에 저장하지 못했습니다. 브라우저 저장 공간이 막혀 있을 수 있습니다."); });
  undo.addEventListener("click", () => { if (!before) return; const ok = put(before); before = null; undo.hidden = true; seen = ""; paint(); tell(res, ok, ok ? "되살리기 전 값으로 되돌렸습니다." : "일부 값을 되돌리지 못했습니다."); });
  copy.addEventListener("click", async () => {
    seen = ""; paint(); const t = out.value, sig = bakSig(now()); if (!t) return; let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { out.focus({ preventScroll: true }); out.select(); out.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    if (ok) { try { localStorage.setItem(BAK_AT, JSON.stringify({ at: Date.now(), sig })); } catch (e) { /* 날짜만 못 적음 */ } paint(); }
    tell(said, ok, ok ? "복사했습니다. 메모장이나 카톡에 붙여 넣어야 백업이 끝납니다." : "자동 복사가 막혔습니다. 위 글상자를 길게 눌러 전체 선택한 뒤 복사해 주세요.");
  });
  const safe = () => { try { paint(); } catch (e) { /* 이 칸이 실패해도 목록은 그대로 */ } };
  view.appendChild(box);
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  setInterval(() => { if (!document.hidden && currentTab === "watch" && document.activeElement !== out) safe(); }, 3000);
  safe();
})();
