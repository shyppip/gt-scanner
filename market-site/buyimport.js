// buyimport.js — 관심종목 탭 "산 기록 · 평균 단가" 카드 안 "여러 건 붙여 넣기" (2026-12-24 개발 작업). 한 건씩 적는 칸(buylog.js)과 "산 기록 내보내기"(buyexport.js) 사이.
// 한 줄에 한 건씩 적은 글, 표에서 복사한 줄(탭 · 쉼표), "산 것 하나씩" 표(CSV)를 읽는다. 읽은 결과를 줄마다 먼저 보이고, 사람이 단추를 눌러야 기록에 들어가며 한 번 되돌릴 수 있다.
// 뜻이 둘 이상인 줄은 짐작하지 않고 빼며 까닭을 적는다. 수의 순서는 주 수 → 가격 → 환율이고, "주" · "$" · "원" 같은 단위나 "수량" · "단가" · "환율" 이름이 붙으면 순서와 상관없이 그 뜻으로 읽는다.
// 이미 있는 기록(티커 · 날 · 주 수 · 가격이 같음)은 있는 개수만큼 뺀다. 같은 글을 두 번 넣어도 늘지 않는다.
// 기록은 buylog.js 의 bylClean 을 거쳐 localStorage "buy-log-v1"(BYL_KEY)에 넣고 storage 이벤트로 다른 카드에 알린다. 커넥터·db·외부로 보내지 않는다. 글자는 textContent 로만.
// buylog.js 다음에 불러온다. bimParse · bimPick · bimOdd · bimRows 는 node 로 테스트할 수 있다.
const BIM_LEN = 40000, BIM_OUT = 0.05, BIM_SHOW = 8, BIM_BADS = 20;   // LEN = 붙여 넣는 글 길이 한도, OUT = 그날 저가~고가를 이만큼 넘게 벗어나면 알림
const BIM_WHY = {
  date: "산 날(연 · 월 · 일)을 찾지 못했습니다", dates: "날짜가 둘 이상입니다. 산 날만 남겨 주세요", badday: "없는 날짜입니다", future: "오늘보다 뒤의 날짜입니다",
  sym: "종목 티커(영문)를 찾지 못했습니다", syms: "티커로 보이는 말이 둘 이상입니다", sell: "판 것으로 보입니다. 아래 \"판 기록\"의 \"여러 건 붙여 넣기\"에 넣어 주세요",
  q: "주 수를 찾지 못했습니다", p: "산 가격(달러)을 찾지 못했습니다", twice: "같은 뜻의 수가 둘 이상입니다", many: "수가 너무 많아 무엇인지 알 수 없습니다", num: "수로 읽을 수 없습니다", zero: "주 수나 가격이 0입니다",
  fx: "환율이 500~5,000원이 아닙니다", comma: "천 단위 쉼표인지 칸을 나누는 쉼표인지 알 수 없습니다. 칸은 띄어쓰기로 나눠 주세요", word: "읽지 못한 말이 있습니다", avg: "\"종목별 평균만\" 표에는 산 날이 없습니다. \"산 것 하나씩\"으로 내보낸 표를 넣어 주세요"
};
const BIM_LABEL = { "수량": "q", "주수": "q", "단가": "p", "가격": "p", "체결가": "p", "매수가": "p", "환율": "f", "qty": "q", "price": "p", "fx": "f" };
const BIM_SKIP = new Set(["매수", "구매", "매입", "체결", "산", "삼", "평균", "티커", "종목", "산날", "BUY", "BOUGHT", "AT", "@", "·", "-", "–", "/", "|", "*"]);
// 쉼표로 나뉜 한 줄 → 칸들(따옴표 안의 쉼표는 그대로)
function bimCells(line, sep) {
  const out = []; let s = "", q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === "\"") { if (line[i + 1] === "\"") { s += c; i++; } else q = false; } else s += c; } else if (c === "\"") q = true; else if (c === sep) { out.push(s.trim()); s = ""; } else s += c; }
  out.push(s.trim()); return out;
}
// "1,400.5" → 1400.5, 수가 아니면 null. 쉼표는 세 자리마다 있을 때만 받는다
function bimNum(s) { return /^(\d+|\d{1,3}(,\d{3})+)?(\.\d+)?$/.test(s) && /\d/.test(s) ? Number(s.replace(/,/g, "")) : null; }
// 글자로 적은 날 → "2026-06-15" 또는 null(없는 날)
function bimDay(y, m, d) { const s = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"), t = Date.parse(s + "T00:00:00Z"); return t > 0 && new Date(t).toISOString().slice(0, 10) === s ? s : null; }
// 값이 갖춰졌는지 보고 {ok:true, sym, d, q, p, f?} 또는 {ok:false, why, at?}
function bimMake(sym, d, q, p, f, today) {
  if (d > today) return { ok: false, why: "future" }; if (q == null) return { ok: false, why: "q" }; if (p == null) return { ok: false, why: "p" };
  if (!(q > 0 && p > 0 && q <= 1e9 && p <= 1e9)) return { ok: false, why: "zero" }; if (f != null && !(f >= 500 && f <= 5000)) return { ok: false, why: "fx" };
  return Object.assign({ ok: true, sym, d, q, p }, f != null ? { f } : {});
}
// 한 줄 → {d 날짜, T 칸들("\u0001" 은 날짜가 있던 자리)} 또는 {why, at?}. "판 기록"의 붙여 넣기(sellimport.js)도 쓴다
function bimSplit(raw) {
  const no = (why, at) => Object.assign({ why }, at ? { at } : {});
  const days = []; let s = raw.replace(/(?:오전|오후)?\s*(?<!\d)\d{1,2}:\d{2}(?::\d{2})?(?!\d)/g, " ");
  const take = (y, m, d) => { days.push(bimDay(+y < 100 ? 2000 + +y : +y, +m, +d)); return " \u0001 "; };
  s = s.replace(/(?<![\d.])(20\d{2})\s*(?:[-./]|년)\s*(\d{1,2})\s*(?:[-./]|월)\s*(\d{1,2})(?!\d)(?:\s*일|\.(?!\d))?/g, (_, y, m, d) => take(y, m, d))
    .replace(/(?<![\d.$₩])(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?![\d.,]*\d|\s*[주원])/g, (_, y, m, d) => take(y, m, d))
    .replace(/(?<![\d/.])(2\d)\/(\d{1,2})\/(\d{1,2})(?![\d/])/g, (_, y, m, d) => take(y, m, d));
  if (!days.length) return no("date"); if (days.length > 1) return no("dates"); if (!days[0]) return no("badday");
  s = s.replace(/([$₩])\s+(?=[\d.])/g, "$1").replace(/(\d)\s+(주|원|달러|usd|krw)(?![가-힣A-Za-z])/gi, "$1$2").replace(/([가-힣])\s*:\s*/g, "$1 ");
  // 쉼표: 탭이 있으면 탭이 칸을 나눈다. 쉼표가 수와 수 사이에만 있으면 천 단위, 그 밖의 글자 옆에 있으면 칸을 나누는 쉼표
  let T, tight = false; const bare = s.replace(/\s*\u0001\s*/g, "\u0001");
  if (s.includes("\t")) T = bimCells(s, "\t").flatMap(c => c.split(/\s+/));
  else if (/,\s/.test(bare)) T = s.split(/,\s+|\s+/).map(c => c.replace(/^,|,$/g, ""));
  else if (/(^|[^\d]),|,([^\d.]|$)/.test(bare)) { T = bimCells(s, ",").flatMap(c => c.split(/\s+/)); tight = !s.includes("\""); }
  else T = s.split(/\s+/);
  T = T.filter(c => c);
  // 따옴표 없이 쉼표로 나눈 줄에서 1~3자리 수 바로 뒤에 세 자리 수가 맨 끝에 오고 칸이 셋이면 "1,400"이 잘린 것일 수 있다
  if (tight) { const N = T.filter(c => /^\$?\d+(\.\d+)?(원|주|달러)?$/.test(c)); for (let i = 1; i < N.length; i++) if (N.length > 2 && /^\$?\d{1,3}$/.test(N[i - 1]) && /^\d{3}(\.\d+)?(원|달러)?$/.test(N[i]) && (N.length > 3 || i === N.length - 1)) return no("comma"); }
  return { d: days[0], T };
}
// 자유롭게 적은 한 줄
function bimLine(raw, today) {
  const no = (why, at) => Object.assign({ ok: false, why }, at ? { at } : {});
  if (/매도|팔았|판\s*것|(^|[^A-Za-z])(sell|sold)(?![A-Za-z])/i.test(raw)) return no("sell");
  const P = bimSplit(raw); if (P.why) return no(P.why, P.at);
  const V = { q: null, p: null, f: null }, free = [], syms = []; let want = "";
  for (const t0 of P.T) {
    if (t0 === "\u0001") continue;
    let t = t0.replace(/^@(?=.)/, ""); const lab = BIM_LABEL[t.toLowerCase()]; if (lab) { want = lab; continue; }
    const m = /^([$₩]?)([\d.,]*\d[\d.,]*)(주|원|달러|usd|krw)?$/i.exec(t);
    if (m) {
      const v = bimNum(m[2]), u = (m[3] || "").toLowerCase(); if (v == null) return no("num", t0);
      const kind = u === "주" ? "q" : m[1] === "$" || u === "달러" || u === "usd" ? "p" : m[1] === "₩" || u === "원" || u === "krw" ? "f" : want; want = "";
      if (!kind) free.push(v); else if (V[kind] != null) return no("twice", t0); else V[kind] = v; continue;
    }
    if (BIM_SKIP.has(t.toUpperCase())) continue;
    if (/^[A-Za-z][A-Za-z0-9.\-]{0,9}$/.test(t)) { if (!["USD", "KRW"].includes(t.toUpperCase())) syms.push(t.toUpperCase()); continue; }
    return /\d/.test(t) && !/[가-힣A-Za-z]/.test(t) ? no("num", t0) : no("word", t0);
  }
  for (const v of free) { const k = ["q", "p", "f"].find(x => V[x] == null); if (!k) return no("many"); V[k] = v; }
  const S = [...new Set(syms)]; if (!S.length) return no("sym"); if (S.length > 1) return no("syms", S.slice(0, 3).join(" · "));
  return bimMake(S[0], P.d, V.q, V.p, V.f, today);
}
// 붙여 넣은 글 → {items: [{n 줄 번호, raw, ok, sym, d, q, p, f? | why, at?}], big}. 빈 줄은 건너뛴다. today = 이 날까지의 기록만 받는다
function bimParse(text, today) {
  const t = String(text || ""); if (t.length > BIM_LEN) return { items: [], big: true };
  const L = t.replace(/^\ufeff/, "").replace(/\u00a0/g, " ").split(/\r\n|\r|\n/), items = []; let H = null, sep = ",", avg = false;
  L.forEach((raw, i) => {
    if (!raw.trim()) return; const put = o => items.push(Object.assign({ n: i + 1, raw: raw.trim().slice(0, 80) }, o)), low = raw.toLowerCase();
    if (/(^|[,\t"])ticker(["\t,]|$)/.test(low)) {   // 이 화면에서 내보낸 표의 첫 줄
      sep = raw.includes("\t") ? "\t" : ","; const h = bimCells(low.trim(), sep);
      if (["date_us", "ticker", "qty", "price_usd"].every(k => h.includes(k))) { H = h; avg = false; return; }
      H = null; if (h.includes("qty_left")) { avg = true; return; } if (h.includes("sell_price_usd")) { put({ ok: false, why: "sell" }); return; }
    }
    if (avg) { put({ ok: false, why: "avg" }); return; }
    if (!H) { put(bimLine(raw, today)); return; }
    const c = bimCells(raw.trim(), sep), g = k => { const j = H.indexOf(k); return j < 0 ? "" : (c[j] || "").trim(); }, day = /^(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\.?$/.exec(g("date_us")), d = day ? bimDay(+day[1], +day[2], +day[3]) : null, sym = g("ticker").toUpperCase();
    if (!d) return put({ ok: false, why: day ? "badday" : "date" }); if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym)) return put({ ok: false, why: "sym" });
    // 저장된 종가를 대신 쓴 환율은 적은 값이 아니므로 비워 둔다
    const f = g("fx") && (H.indexOf("fx_basis") < 0 || g("fx_basis") === "적어 넣음") ? bimNum(g("fx")) : undefined; if (f === null) return put({ ok: false, why: "num", at: g("fx") });
    put(bimMake(sym, d, bimNum(g("qty")), bimNum(g("price_usd")), f, today));
  });
  return { items, big: false };
}
const bimKey = x => [x.sym, x.d, x.q, x.p].join("|");
// 이미 있는 기록과 겹치는 것(있는 개수만큼)에 dup, 글 안에서 되풀이된 것에 again 을 붙인다 → 새로 넣을 것
function bimPick(items, rows) {
  const have = new Map(), seen = new Set(); rows.forEach(x => have.set(bimKey(x), (have.get(bimKey(x)) || 0) + 1));
  return items.filter(x => { if (!x.ok) return false; const k = bimKey(x), n = have.get(k) || 0; x.dup = n > 0; x.again = false; if (n > 0) { have.set(k, n - 1); return false; } x.again = seen.has(k); seen.add(k); return true; });
}
// 저장 일봉으로 의심되는 곳: "shut" 미국 장이 쉰 날, "out" 그날 저가~고가를 크게 벗어난 가격, "" 이상 없음 또는 알 수 없음. bars = 옛날이 앞, k = 그 뒤 분할 비율
function bimOdd(x, bars, k) {
  if (!bars.length || x.d < bars[0].d || x.d > bars[bars.length - 1].d) return ""; const b = bars.find(r => r.d === x.d); if (!b) return "shut";
  const p = x.p / k; return b.h > 0 && b.l > 0 && (p > b.h * (1 + BIM_OUT) || p < b.l * (1 - BIM_OUT)) ? "out" : "";
}
// 새로 넣을 것 → 기록 모양. 같은 날 산 것의 앞뒤가 남도록 id 를 준다(최근 것이 위인 글이면 아래부터)
function bimRows(list, now) {
  const down = list.length > 1 && list[0].d > list[list.length - 1].d, t = now.toString(36);
  return list.map((x, i) => Object.assign({ id: t + "z" + (down ? list.length - 1 - i : i).toString(36).padStart(3, "0"), sym: x.sym, d: x.d, q: x.q, p: x.p }, x.f != null ? { f: x.f } : {}));
}
if (typeof module !== "undefined") module.exports = { BIM_WHY, bimCells, bimNum, bimDay, bimSplit, bimOdd, bimLine, bimParse, bimPick, bimRows };

if (typeof document !== "undefined" && typeof window !== "undefined") (() => {
  const host = document.querySelector("#hblog .byin"), form = host && host.querySelector("form"); if (!form || typeof BYL_KEY !== "string") return;
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (tag === "button") x.type = "button"; if (to) to.appendChild(x); return x; };
  const B = "#bimBox", css = el(document.head, "style"); css.textContent = B + ">.wbtn{align-self:flex-start}" + B + " .wxpanel{background:var(--bg)}" + B + " textarea{overflow-wrap:anywhere;white-space:pre-wrap;font-size:16px;text-transform:none}" + B + " .bima{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}" + B + " li b{overflow-wrap:anywhere}" + B + " .bimx{font-family:var(--num);color:var(--ink)}";
  const SHUT = "여러 건 붙여 넣기 ▾", box = el(null, "section", "wxbox"), top = el(box, "button", "wbtn", SHUT), panel = el(box, "div", "wxpanel"); box.id = "bimBox"; top.id = "bimBtn"; panel.id = "bimPanel"; panel.hidden = true;
  box.setAttribute("aria-label", "산 기록 여러 건 붙여 넣기"); top.setAttribute("aria-expanded", "false"); top.setAttribute("aria-controls", "bimPanel");
  el(panel, "p", "", "한 줄에 한 건씩, 티커 · 산 날 · 주 수 · 가격(달러) · 환율(비워도 됨) 순서로 적거나 붙여 넣으세요. 아래 \"산 기록 내보내기\"의 \"산 것 하나씩\" 표(CSV)도 읽습니다.");
  const ta = el(panel, "textarea"); ta.id = "bimText"; ta.rows = 5; ta.spellcheck = false; ta.setAttribute("autocapitalize", "off"); ta.setAttribute("aria-label", "붙여 넣을 산 기록"); ta.placeholder = "MU 2026-06-15 10 100.5 1400\nNVDA 2026/7/1 3주 $180";
  const sum = el(panel, "p"), out = el(panel, "ul"), acts = el(panel, "div", "bima"), go = el(acts, "button", "wbtn on"), more = el(acts, "button", "wbtn"), undo = el(acts, "button", "wbtn"), say = el(panel, "p"); go.id = "bimGo"; undo.id = "bimUndo"; more.id = "bimMore"; sum.id = "bimSum"; say.setAttribute("role", "status"); sum.setAttribute("aria-live", "polite"); out.setAttribute("aria-label", "읽은 결과");
  el(panel, "p", "byf", "산 날은 미국 날짜입니다. 한국 시간으로 자정을 넘겨 산 것은 증권사 앱에 하루 뒤로 적혀 있을 수 있습니다. 넣기 전에 아래로 읽은 값이 맞는지 봐 주세요. 붙여 넣은 글은 이 기기 밖으로 보내지 않습니다.");
  form.nextElementSibling ? form.nextElementSibling.after(box) : host.appendChild(box);
  let all = false, last = null, pick = [];
  const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), load = () => { try { return bylClean(JSON.parse(localStorage.getItem(BYL_KEY))); } catch (e) { return []; } };
  const sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 6 }) + "주", usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), won = v => v.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "원";
  const bars = s => { const b = typeof books !== "undefined" ? books[s] : null; return b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0) : []; };
  const ratio = x => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === x.sym) : null; return bylSplit(m && m.splits, x.d); };
  const store = rows => { try { localStorage.setItem(BYL_KEY, JSON.stringify(rows)); } catch (e) { return false; } dispatchEvent(new StorageEvent("storage", { key: BYL_KEY })); return true; };
  const tell = (t, good) => { say.textContent = t; say.className = good ? "byok" : "byw"; };
  function paint() {
    const { items, big } = bimParse(ta.value, today()), rows = load(); pick = bimPick(items, rows); out.textContent = "";
    const bad = items.filter(x => !x.ok), dup = items.filter(x => x.dup), room = BYL_MAX - rows.length, over = pick.length > room;
    pick.forEach(x => { x.odd = bimOdd(x, bars(x.sym), ratio(x)); }); const odd = pick.filter(x => x.odd || x.again), good = pick.filter(x => !x.odd && !x.again), show = all ? good : good.slice(0, BIM_SHOW);
    sum.className = big || over ? "byw" : ""; sum.hidden = !big && !items.length;
    sum.textContent = big ? "글이 너무 깁니다. 나눠서 붙여 넣어 주세요." : "새로 넣을 것 " + pick.length + "건" + (dup.length ? " · 이미 있어 뺀 것 " + dup.length + "건" : "") + (bad.length ? " · 읽지 못한 줄 " + bad.length + "개" : "") + (over ? ". 기록은 " + BYL_MAX + "건까지라 " + Math.max(0, room) + "건만 더 넣을 수 있습니다. 줄을 줄여 주세요." : "");
    const line = x => { const li = el(out, "li"); el(li, "b", "", x.sym + " " + sh(x.q)); el(li, "span", "num byv", usd(x.p)); el(li, "small", "num", x.d); el(li, "small", "num byv", x.f != null ? "환율 " + won(x.f) : "환율 비움"); return li; };
    bad.slice(0, BIM_BADS).forEach(x => { const li = el(out, "li"); el(li, "small", "byr bimx", x.n + "번째 줄: " + x.raw); el(li, "small", "byr byw", BIM_WHY[x.why] + (x.at ? " (" + x.at + ")" : "") + "."); });
    if (bad.length > BIM_BADS) el(el(out, "li"), "small", "byr byw", "읽지 못한 줄이 " + (bad.length - BIM_BADS) + "개 더 있습니다.");
    odd.forEach(x => { const li = line(x); if (x.odd) el(li, "small", "byr byw", x.odd === "shut" ? "저장된 일봉에 없는 날입니다. 미국 장이 쉰 날이거나 한국 날짜일 수 있습니다." : "그날 거래된 가격 범위를 5% 넘게 벗어납니다. 주 수와 가격이 서로 뒤바뀌었는지 봐 주세요."); if (x.again) el(li, "small", "byr byw", "글 안에 똑같은 줄이 또 있습니다. 나눠 산 것이 맞으면 그대로 두세요."); });
    show.forEach(line); out.hidden = !out.children.length; more.hidden = good.length <= BIM_SHOW; more.textContent = all ? "줄여 보기" : "나머지 " + (good.length - BIM_SHOW) + "건도 보기";
    go.disabled = !pick.length || over; go.textContent = pick.length ? pick.length + "건 기록에 넣기" : "기록에 넣기"; undo.hidden = !last;
    undo.textContent = last ? "방금 넣은 " + last.length + "건 빼기" : "";
  }
  top.addEventListener("click", () => { panel.hidden = !panel.hidden; top.setAttribute("aria-expanded", String(!panel.hidden)); top.textContent = panel.hidden ? SHUT : "여러 건 붙여 넣기 접기 ▴"; if (!panel.hidden) paint(); });
  ta.addEventListener("input", e => { e.stopPropagation(); all = false; say.textContent = ""; paint(); });
  more.addEventListener("click", () => { all = !all; paint(); });
  go.addEventListener("click", () => {
    paint(); if (go.disabled) return; const add = bimRows(pick, Date.now()), rows = bylClean(load().concat(add)); if (!store(rows)) { tell("이 기기에 저장하지 못했습니다. 기록은 바뀌지 않았습니다.", false); return; }
    last = add.map(x => x.id); const left = bimParse(ta.value, today()).items.filter(x => !x.ok).length; if (!left) ta.value = ""; all = false; paint();
    tell(add.length + "건을 기록에 넣었습니다." + (left ? " 읽지 못한 줄은 고치면 이어서 넣을 수 있습니다(이미 넣은 줄은 다시 들어가지 않음)." : "") + " 내 보유 칸은 아래 단추를 눌러야 바뀝니다.", true);
  });
  undo.addEventListener("click", () => { if (!last) return; const ids = new Set(last), rows = load(), rest = rows.filter(x => !ids.has(x.id)); if (!store(rest)) { tell("이 기기에 저장하지 못해 빼지 못했습니다.", false); return; } last = null; paint(); tell((rows.length - rest.length) + "건을 뺐습니다.", true); });
  addEventListener("storage", e => { if (e.key === BYL_KEY && !panel.hidden) paint(); });
  document.addEventListener("books-ready", () => { if (!panel.hidden) paint(); });
  paint();
})();
