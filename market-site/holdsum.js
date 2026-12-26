// holdsum.js — 관심종목 탭 "내 보유 한눈에" 카드 (2026-12-22 14:12 개발 작업).
// 종목마다 적은 평균 단가·주식 수(차트 탭 "평균 단가 계산기"와 같은 값, 기기 저장 "avg-calc-v1")를 모아 전체 평가 금액·손익·이번 움직임·종목별 비중을 셈한다.
// 이 카드의 "보유 적기"에서 관심종목 전체를 한 번에 적을 수도 있다. 읽고 쓰는 길은 avgcalc.js 의 avcMap·avcSet 하나뿐이다(두 화면 값이 갈리지 않게).
// 더하기·나누기일 뿐 — 비중을 권하거나 사고팔라는 말, 예측은 만들지 않는다(고정 규칙 1-6). 계좌와 이어지지 않고 적은 값은 어디로도 보내지 않는다. 커넥터는 부르지 않는다. 글자는 textContent 로만.
// watchsum.js 다음, status.js 앞에 불러온다. hsmCalc·hsmDay 는 node 로 테스트할 수 있다.
// list = [{ sym, avg, qty, px(없으면 null), now(지금 가격인지), d(종가 날짜), bar(장이 쉴 때 받아 둔 마지막 거래일 종가인지), r(이번 등락률 %, 모르면 null) }]
function hsmCalc(list) {
  const own = list.filter(x => x.avg > 0 && x.qty > 0), L = own.filter(x => x.px > 0), miss = own.filter(x => !(x.px > 0)).map(x => x.sym);
  if (!L.length) return { rows: [], miss, value: 0, cost: 0, pnl: 0, pct: null, day: null };
  const rows = L.map((x, i) => ({ i, sym: x.sym, avg: x.avg, qty: x.qty, px: x.px, value: x.px * x.qty, cost: x.avg * x.qty })), sum = k => rows.reduce((s, x) => s + x[k], 0), value = sum("value"), cost = sum("cost");
  rows.forEach(x => { x.pnl = x.value - x.cost; x.pct = (x.px / x.avg - 1) * 100; x.w = x.value / value * 100; });
  return { rows: rows.sort((a, b) => b.value - a.value || a.i - b.i), miss, value, cost, pnl: value - cost, pct: (value / cost - 1) * 100, day: hsmDay(L) };
}
// 이번 움직임(달러): 지금 가격을 받은 종목이 있으면 그 종목들로만, 없으면 저장 종가 날짜가 모두 같을 때만 더한다 — 다른 날의 움직임을 섞지 않으려고
// 돌려주는 값: { usd, pct, n, now, out(뺀 종목), d } 또는 { why: "days" | "none", out: [] }
function hsmDay(L) {
  const know = L.filter(x => x.r != null && isFinite(x.r) && x.r > -100), live = know.filter(x => x.now); let use = live.length ? live : know;
  if (!use.length) return { why: "none", out: [] };
  // 받아 둔 마지막 거래일 종가(bar)가 있으면 가장 최근 그 날짜의 종목으로만 더하고 나머지는 뺀 종목으로 알린다
  if (!live.length && use.some(x => x.bar)) { const top = use.reduce((m, x) => (x.d > m ? x.d : m), ""); use = use.filter(x => x.d === top); }
  if (!live.length && new Set(use.map(x => x.d)).size > 1) return { why: "days", out: [] };
  let usd = 0, base = 0; use.forEach(x => { const v = x.px * x.qty, b = v / (1 + x.r / 100); usd += v - b; base += b; });
  return { usd, pct: usd / base * 100, n: use.length, now: !!live.length, d: live.length ? "" : use[0].d, out: L.filter(x => !use.includes(x)).map(x => x.sym) };
}
if (typeof module !== "undefined") module.exports = { hsmCalc, hsmDay };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const form = document.getElementById("watchForm"); if (!form || typeof books === "undefined" || typeof watchItems !== "function" || typeof window.avcMap !== "function") return;
  const KEY = "watch-hold-open"; let open = window.innerWidth >= 820, edit = false, painted = "", editFor = "", fx = null;
  try { const v = localStorage.getItem(KEY); if (v != null) open = v === "1"; } catch (e) { /* 기억 못 해도 동작 */ }
  const keep = () => { try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) { /* 기억만 못 함 */ } };
  const st = document.createElement("style"), B = "#hsm";
  st.textContent = B + "{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:6px 14px 12px;display:flex;flex-direction:column;gap:8px}" + B + "[hidden]," + B + " [hidden]{display:none!important}"
    + B + " .hsh{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:40px;width:100%;padding:0;text-align:left;font-size:15px;font-weight:600}" + B + " .hsh i{font-style:normal;font-size:12px;font-weight:400;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:4px 11px}"
    + B + " p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}" + B + " .hsout{display:flex;flex-direction:column;gap:8px}" + B + " .hsbig{font-size:20px;font-weight:600;color:var(--ink);line-height:1.25}" + B + " .hsbig small{font-family:var(--body);font-size:12.5px;font-weight:400;color:var(--soft)}" + B + " p b{font-weight:600;color:var(--ink)}" + B + " p b.up{color:var(--up)}" + B + " p b.down{color:var(--down)}" + B + " .hsf{font-size:11.5px;color:var(--muted)}" + B + " .hsw{color:var(--ma5)}"
    + B + " ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}" + B + " li{border-bottom:1px solid var(--line)}" + B + " li button{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:2px 12px;align-items:baseline;padding:9px 0;text-align:left;font-size:13.5px}" + B + " li b{font-weight:600}" + B + " li small{font-size:11.5px;color:var(--muted);overflow-wrap:anywhere}" + B + " li .hsr{text-align:right;min-width:78px}" + B + " li .hsbar{grid-column:1/-1;height:5px;border-radius:3px;background:var(--bg);overflow:hidden;margin-top:3px}" + B + " li .hsbar i{display:block;height:100%;border-radius:3px;background:var(--ma20)}"
    + B + " .hsed{display:grid;grid-template-columns:minmax(48px,auto) minmax(0,1fr) minmax(0,1fr);gap:6px 8px;align-items:center;font-size:13px}" + B + " .hsed>span{color:var(--soft);font-size:12px}" + B + " .hsed>b{font-weight:600}"
    + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}" + B + " .wbtn{align-self:flex-start}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const sgn = v => (v < 0 ? "\u2212" : "+"), tone = v => (Math.abs(v) < 0.005 ? "" : v < 0 ? "down" : "up"), num = (v, k) => v.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  const usd = v => "$" + num(v, v < 100000 ? 2 : 0), gain = v => (Math.abs(v) < 0.005 ? "$0" : sgn(v) + "$" + num(Math.abs(v), Math.abs(v) < 1000 ? 2 : 0)), pct = v => (Math.abs(v) < 0.05 ? "0.0%" : sgn(v) + num(Math.abs(v), 1) + "%");
  const won = v => "약 " + Math.round(v).toLocaleString("en-US") + "원", sh = v => v.toLocaleString("en-US", { maximumFractionDigits: 4 }) + "주", md = d => (+d.slice(5, 7)) + "/" + (+d.slice(8, 10));
  const hm = ms => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const ask = (fn, s) => { try { return typeof window[fn] === "function" ? window[fn](s) : null; } catch (e) { return null; } };
  const box = document.createElement("section"); box.id = "hsm"; box.setAttribute("aria-label", "내 보유 한눈에"); box.hidden = true; form.before(box);
  const head = el(box, "button", "hsh", "내 보유 한눈에"), arrow = el(head, "i"); head.type = "button";
  const out = el(box, "div", "hsout"), ed = el(box, "div", "hsed"), go = el(box, "button", "wbtn"), foot = el(box, "p", "hsf"); go.type = "button"; ed.id = "hsmEdit"; go.setAttribute("aria-controls", "hsmEdit");
  // 셈에 쓰는 가격은 평균 단가 계산기와 같은 순서: 6시간 안에 받은 지금 가격 > 장이 쉴 때 받아 둔 마지막 거래일 종가(watchmove.js watchBarGet) > 저장된 마지막 종가
  function one(sym, m) {
    const b = books[sym], last = b && b.rows ? b.rows.filter(r => r && !r.live && r.c > 0).pop() : null, g = ask("watchNowGet", sym), M = ask("watchMoveSaved", sym), now = !!(g && g.price > 0 && Date.now() - g.at <= AVC_NOW), B = now ? null : ask("watchBarGet", sym);
    if (B) return { sym, avg: avcNum(m.avg), qty: avcNum(m.qty), px: B.px, now: false, at: 0, live: false, d: B.d, r: B.r, ext: false, bar: true };
    return { sym, avg: avcNum(m.avg), qty: avcNum(m.qty), px: now ? g.price : last ? (typeof window.sphPx === "function" ? window.sphPx(sym, last) : last.c) : null, now, at: now ? g.at : 0, live: now && !!g.live, d: !now && last ? last.d : "", r: M && !!M.now === now && isFinite(M.r) ? M.r : null, ext: !!(M && M.now && !M.whole) };
  }
  // 보유 적기: 관심종목(내 순서) + 이미 적어 둔 다른 종목. 종목 목록이 바뀔 때만 새로 만든다 — 1분마다 오는 가격 때문에 적던 칸이 사라지지 않게
  function form2(syms, map) {
    const k = syms.join(); if (editFor === k) return; editFor = k; ed.textContent = "";
    ["종목", "평균 단가 ($)", "주식 수"].forEach(t => el(ed, "span", "", t));
    syms.forEach(s => { el(ed, "b", "", s); [["avg", "평균 단가"], ["qty", "주식 수"]].forEach(([f, name]) => { const i = el(ed, "input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 20; i.placeholder = "–"; i.dataset.hss = s; i.dataset.hsf = f; i.value = (map[s] || {})[f] || ""; i.setAttribute("aria-label", s + " " + name); }); });
  }
  function paint() {
    if (typeof watchReady !== "undefined" && !watchReady) return;
    const map = window.avcMap(), mine = watchItems(order, W.docs).map(x => x.sym), all = mine.concat(Object.keys(map).filter(s => !mine.includes(s) && (map[s].avg || map[s].qty)));
    if (!all.length) { box.hidden = true; return; }
    const list = all.filter(s => map[s]).map(s => one(s, map[s])), R = hsmCalc(list), bad = list.filter(x => Number.isNaN(x.avg) || Number.isNaN(x.qty)).map(x => x.sym), half = list.filter(x => !bad.includes(x.sym) && (x.avg > 0) !== (x.qty > 0)).map(x => x.sym);
    box.hidden = false; if (head.getAttribute("aria-expanded") !== String(open)) { head.setAttribute("aria-expanded", String(open)); arrow.textContent = open ? "접기" : "펼치기"; }
    ed.hidden = !open || !edit; go.hidden = !open; foot.hidden = !open; go.textContent = edit ? "적기 마침" : R.rows.length ? "보유 고치기" : "보유 적기"; go.setAttribute("aria-expanded", String(edit)); if (open && edit) form2(all, map); else editFor = "";
    ed.querySelectorAll("input").forEach(i => i.setAttribute("aria-invalid", String(Number.isNaN(avcNum(i.value)))));
    const key = JSON.stringify([open, R, bad, half, fx, list.map(x => [x.at, x.live, x.ext, x.d]), window.avcSaved()]); if (key === painted) return; painted = key;
    const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.hso : ""; out.textContent = "";
    const bold = (p, t, c) => el(p, "b", "num " + (c || ""), t), say = (p, t) => p.appendChild(document.createTextNode(t));
    if (!R.rows.length) el(out, "p", "", "종목마다 평균 단가와 주식 수를 적으면 전체 평가 금액·손익·비중을 한 번에 보여 줍니다." + (open ? "" : " 펼쳐서 적을 수 있습니다."));
    else {
      const b = el(out, "p", "hsbig num", usd(R.value)); if (fx) el(b, "small", "", " " + won(R.value * fx[1]));
      const p = el(out, "p"); say(p, "넣은 돈 " + usd(R.cost) + " · 손익 "); bold(p, gain(R.pnl) + " (" + pct(R.pct) + ")", tone(R.pnl));
      const D = R.day, q = el(out, "p"), used = list.filter(x => x.now && !D.why && !D.out.includes(x.sym));
      if (D.why) say(q, D.why === "days" ? "저장 종가 날짜가 종목마다 달라 하루 움직임은 더하지 않았습니다." : "이번 움직임을 알 수 있는 종목이 없습니다.");
      else { say(q, (D.now ? (used.every(x => x.ext) ? "시간외 움직임 " : used.some(x => x.ext) ? "이번 움직임 " : "오늘 움직임 ") : md(D.d) + " 하루 움직임 ")); bold(q, gain(D.usd) + " (" + pct(D.pct) + ")", tone(D.usd)); if (D.out.length) say(q, " · 뺀 종목 " + D.out.join(", ")); }
    }
    if (bad.length) el(out, "p", "hsw", "숫자를 다시 확인해 주세요(0보다 큰 숫자만): " + bad.join(", "));
    if (R.miss.length) el(out, "p", "hsw", "가격을 몰라 합계에서 뺀 종목: " + R.miss.join(", "));
    if (half.length) el(out, "p", "", "평균 단가와 주식 수 중 하나만 적혀 합계에 넣지 않은 종목: " + half.join(", "));
    if (open && R.rows.length) {
      const u = el(out, "ul"); u.setAttribute("aria-label", "비중 큰 순 보유 종목");
      R.rows.forEach(x => {
        const b = el(el(u, "li"), "button"); b.type = "button"; b.dataset.hso = x.sym; b.setAttribute("aria-label", x.sym + " 비중 " + x.w.toFixed(1) + "% 손익 " + gain(x.pnl) + " 차트 열기");
        el(b, "b", "", x.sym); el(b, "span", "num hsr", usd(x.value)); el(b, "span", "num hsr " + tone(x.pnl), gain(x.pnl));
        el(b, "small", "num", sh(x.qty) + " × " + usd(x.px)); el(b, "small", "num hsr", "비중 " + x.w.toFixed(1) + "%"); el(b, "small", "num hsr", pct(x.pct)); el(el(b, "span", "hsbar"), "i").style.width = Math.max(1, x.w) + "%";
      });
      const T = R.rows[0]; if (R.rows.length > 1) el(out, "p", "", "비중이 가장 큰 " + T.sym + " 하나가 10% 움직이면 전체는 " + (T.w / 10).toFixed(1) + "%(" + usd(T.value / 10) + ") 움직입니다.");
      if (had) { const f = [...out.querySelectorAll("[data-hso]")].find(z => z.dataset.hso === had); if (f) f.focus({ preventScroll: true }); }
    }
    const inSum = list.filter(x => R.rows.some(z => z.sym === x.sym)), now = inSum.filter(x => x.now), old = inSum.filter(x => !x.now && !x.bar), rest = inSum.filter(x => x.bar), days = [...new Set(old.map(x => x.d))].sort();
    foot.textContent = (inSum.length ? "셈에 쓴 가격: " + [now.length ? "지금 가격 " + now.length + "개(가장 최근 " + hm(Math.max(...now.map(x => x.at))) + " 한국시간" + (now.some(x => !x.live) ? ", 15분 늦은 체결가 포함" : ", 실시간 참고 호가") + ")" : "", rest.length ? [...new Set(rest.map(x => x.d))].sort().map(d => md(d) + " 정규장 종가 " + rest.filter(x => x.d === d).length + "개").join(" · ") + "(장이 쉬어 받아 둔 마지막 거래일 값)" : "", old.length ? "저장 종가 " + old.length + "개(" + (days.length > 1 ? md(days[0]) + "~" : "") + md(days[days.length - 1]) + ")" : ""].filter(Boolean).join(" · ") + ". " : "")
      + (inSum.length && fx ? "원화는 " + fx[0] + " 환율 " + fx[1].toLocaleString("en-US") + "원으로 바꾼 값이며 살 때 환율을 몰라 환차손익은 빠졌습니다. " : "") + "수수료·세금·배당은 넣지 않았습니다. 차트 탭 \"평균 단가 계산기\"와 같은 값을 쓰며 " + (window.avcSaved() ? "이 기기에만 저장됩니다. " : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐). ") + "계좌와 이어지지 않으며 매수·매도 추천이 아닙니다.";
  }
  // holdrisk.js 가 지금 보유(평가 금액)를 읽는 길. 관심종목을 아직 못 읽었으면 null
  window.hsmPx = s => { const p = one(s, {}).px; return p > 0 ? p : null; };   // 안 가진 종목도 같은 순서로 고른 가격(holdsell.js "판 돈으로 다른 종목을 산다면")
  window.hsmGet = () => { if (typeof watchReady !== "undefined" && !watchReady) return null; const map = window.avcMap(); return hsmCalc(Object.keys(map).map(s => one(s, map[s]))); };
  const safe = () => { try { paint(); } catch (e) { /* 이 카드가 실패해도 목록은 그대로 */ } };
  box.addEventListener("input", e => { const d = e.target.dataset; if (d && d.hss) { window.avcSet(d.hss, d.hsf, e.target.value); safe(); } });
  box.addEventListener("click", e => { const o = e.target.closest("[data-hso]"); if (o) { openChart(o.dataset.hso); return; }
    if (e.target.closest(".hsh")) { open = !open; if (!open) edit = false; keep(); safe(); }
    else if (e.target.closest(".wbtn")) { edit = !edit; safe(); if (edit) { const f = ed.querySelector("input"); if (f) f.focus({ preventScroll: true }); } } });
  // 차트 탭 계산기의 "내 보유 한눈에 보기" 버튼
  document.addEventListener("click", e => { if (!e.target.closest || !e.target.closest("#chartAvcGo")) return; open = true; showTab("watch"); safe(); requestAnimationFrame(() => box.scrollIntoView({ block: "start" })); });
  if (typeof renderWatch === "function") { const w0 = renderWatch; renderWatch = function () { const v = w0.apply(this, arguments); safe(); return v; }; }
  const prev = onShow.watch; onShow.watch = function () { if (prev) prev(); safe(); };
  if (typeof window.krwFxFile === "function") window.krwFxFile().then(j => { const L = window.krwFxRows(j), x = L[L.length - 1]; if (x && x[1] > 0) { fx = x; safe(); } }).catch(() => {});
  setInterval(() => { if (!document.hidden && currentTab === "watch") safe(); }, 3000);
  document.addEventListener("books-ready", safe);
})();
