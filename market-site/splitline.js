// splitline.js — 차트 탭 "내 가격선"의 주식 분할 반영 안내와 단추 (2026-12-24 개발 작업).
// 문제: 주식이 분할 · 병합되면 적어 둔 가격선은 앞 기준 그대로라 차트 밖으로 나가고 "지금 가격보다 +300%" 처럼 거리도 틀린다.
// 방법: 선마다 넣은 시각(at)이 있으므로 그 뒤에 분할이 있었는지 본다. data/index.json 의 splits 와, splithold.js 의 sphScan(원값 · 조정 값 일봉 견주기, 고정 규칙 3-5)을 함께 쓴다.
// 스스로 바꾸지 않는다. 단추를 누르면 분할 앞에 적은 선만 ÷ 비율로 바꾸고, 되돌릴 수 있다. 셈만 한다 — 매수 · 매도 신호나 예측이 아니다(고정 규칙 1-6). 글자는 textContent 로만.
// 커넥터: 이미 선언된 Stock Relay alpaca_probe 만. 오늘 적은 선은 확인하지 않고, 나머지도 SPH_EVERY 에 한 번(종목을 묶어 보통 2번 호출). 찾은 분할은 "line-splits-v1"에 둔다. splithold.js 바로 뒤에 불러온다.
// 다른 js 가 쓰는 것: window.splOld(sym, 선) 분할 앞 가격인지, window.splCut(sym, 선, 저장 일봉 마지막 날) 저장 일봉이 아직 분할 앞 값일 때의 비율(pricelines.js).
const SPL_GOT = "line-splits-v1";
// list = plClean 의 선들, waitOf(선) → 아직 반영하지 않은 분할들, fix = plParse, now = ms, day = 오늘(미국 날짜)
// → { list 바꾼 선들, moved: [{t, a 앞 가격, b 뒤 가격}], lost: 바꾸니 다른 선과 같아져 합친 수 }
function splTurn(list, waitOf, fix, now, day) {
  const moved = [], keep = [], turned = [];
  (list || []).forEach(x => {
    const W = waitOf(x); if (!W.length || !W.every(z => z.ok)) { keep.push(x); return; }
    const p = fix((x.p / W.reduce((m, z) => m * z.ratio, 1)).toFixed(6)); if (p == null) { keep.push(x); return; }
    const last = W[W.length - 1].date; moved.push({ t: x.t, a: x.p, b: p }); turned.push(Object.assign({ p, t: x.t, at: now }, last >= day ? { ok: last } : {}));
  });
  const out = keep.slice(); let lost = 0; turned.forEach(x => { const same = out.findIndex(y => y.p === x.p); if (same < 0) out.push(x); else { lost++; if (!out[same].t && x.t) out[same] = Object.assign({}, out[same], { t: x.t }); } });
  return { list: out.sort((a, b) => b.p - a.p), moved, lost };
}
// 2026-12-30 15:50 개발 작업(후보 12 · 실패 안내 통일): 분할 확인(Stock Relay)이 커넥터가 없거나 실패하면 예전에는 아무 말 없이 넘어갔다. 이제 지금 종목의 가격선 칸 위에 까닭을 다른 카드의 커넥터 안내(ui.js connNone · connWhy · connBad, splithold.js sphWhyText)와 같은 형식으로 보인다.
// splWhyNone() → 커넥터가 없을 때 글. splFailNote(s, why) → {title, text, tail} 또는 null(종목이 없을 때)
function splWhyNone() { const S = "Stock Relay", w = "적어 둔 가격선 뒤의 주식 분할을 확인합니다"; return typeof connNone === "function" ? connNone(S, w) : S + " 커넥터 · Claude 앱 밖에서 열림 — Claude 앱에서 이 화면을 열면 " + w + "."; }
function splFailNote(s, why) {
  const t = String(s || "").replace(/[<>&]/g, "").slice(0, 12); if (!t) return null;
  const w = String(why || "").replace(/[<>&]/g, "").trim() || (typeof sphWhyText === "function" ? sphWhyText("err") : "Stock Relay 커넥터 · 받지 못함 — 10분 뒤에 다시 확인합니다.");
  return { title: "주식 분할 확인 못 함 · " + t, text: w, tail: "가격선을 적은 뒤 분할이 없었다면 차트의 가격선은 그대로 맞습니다. 확인되면 이 안내는 사라집니다." };
}
if (typeof module !== "undefined") module.exports = { splTurn, splWhyNone, splFailNote };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const host = document.getElementById("plBox"); if (!host || typeof window.sphScan !== "function" || typeof plClean !== "function") return;
  const DAY = /^20\d{2}-\d{2}-\d{2}$/, us = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms == null ? Date.now() : ms));
  const read = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }, lines = () => plClean(read(PL_KEY)), symNow = () => (typeof state !== "undefined" && state.sym) || "";
  let G = read(SPL_GOT), busy = false, done = null, painted = null, warn = "", noMcp = "";   // noMcp = 커넥터가 없을 때 까닭 글
  const idx = s => { const m = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === s) : null; return ((m && m.splits) || []).filter(z => z && DAY.test(z.date || "") && z.ratio > 0).map(z => ({ date: z.date, ratio: +z.ratio, ok: true })); };
  const mine = s => (G[s] && Array.isArray(G[s].list) ? G[s].list : []).filter(z => z && DAY.test(z.date || "") && z.ratio > 0);
  const waitOf = (s, x) => (x && x.at > 0 ? sphWaitList({ d: us(x.at), ok: x.ok }, sphJoin(idx(s), mine(s))) : []);   // 넣은 시각을 모르는 선(at 0)은 판단하지 않는다
  window.splOld = (s, x) => waitOf(s, x).length > 0;
  // 저장 일봉의 마지막 날 뒤에 분할이 있고 index.json 에 아직 없으면 저장 일봉은 분할 앞 값이다. 이미 뒤 가격인 선만 비율을 곱해 견준다
  window.splCut = (s, x, d) => { const I = idx(s), W = waitOf(s, x); return mine(s).filter(z => z.date > d && z.ok && !W.some(w => w.date === z.date) && sphJoin(I, [z]).length > I.length).reduce((k, z) => k * z.ratio, 1); };
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const usd = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }), md = d => +d.slice(0, 4) + "년 " + +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const st = document.createElement("style"); st.textContent = "#spl{display:flex;flex-direction:column;gap:8px}#spl:empty{display:none}#spl .slb{border:1px solid var(--ma5);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}#spl b{font-size:14px;font-weight:600;color:var(--ink)}#spl p{margin:0;font-size:13px;color:var(--soft);overflow-wrap:anywhere}#spl .slr{font-size:14px;color:var(--ink)}#spl .slg{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}#spl .slf{font-size:11.5px;color:var(--muted)}"; document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "spl"; box.setAttribute("aria-live", "polite"); host.querySelector(".pllist").before(box);
  function paint() {
    const s = symNow(), L = lines()[s] || [], hit = L.map(x => ({ x, W: waitOf(s, x) })).filter(o => o.W.length), hot = !hit.length && L.length > 0 && !!G[s] && G[s].wait === true, d = done && done.s === s ? done : null, first = L.filter(x => x.at > 0).map(x => us(x.at)).sort()[0], g = G[s],
      fail = hit.length || !first || first >= us() ? null : noMcp ? (g && g.from === first && !g.bad ? null : splFailNote(s, noMcp)) : (g && g.bad && g.from === first ? splFailNote(s, g.why) : null),
      key = JSON.stringify([s, hit, L.length, hot, d && d.say, warn, fail]); if (key === painted) return; painted = key; box.textContent = "";
    if (fail) { const b = el(box, "div", "slb"); el(b, "b", "", fail.title); el(b, "p", "", fail.text); el(b, "p", "slf", fail.tail); }
    if (d) { const b = el(box, "div", "slb"); el(b, "b", "", s + " 가격선에 분할을 반영했습니다"); el(b, "p", "", d.say); btn(el(b, "div", "slg"), "되돌리기", "undo", s); }
    if (hit.length) {
      const b = el(box, "div", "slb"), Z = []; hit.forEach(o => o.W.forEach(z => { if (!Z.some(y => y.date === z.date)) Z.push(z); })); Z.sort((p, q) => (p.date < q.date ? -1 : 1)); const sure = Z.every(z => z.ok), same = hit.some(o => o.W.some(z => z.date === us(o.x.at)));
      el(b, "b", "", s + " · " + Z.map(z => md(z.date) + " " + (z.ok ? spdName(z.ratio) : "분할 또는 병합")).join(", "));
      if (!sure) el(b, "p", "", "그 앞에 적은 가격선이 " + hit.length + "개 있지만 비율을 정확히 읽지 못했습니다. 지운 뒤 지금 기준 가격으로 다시 적어 주세요.");
      else {
        el(b, "p", "", same ? "분할 첫날에 적은 선이 있어 어느 기준인지 알 수 없습니다. 맞는 쪽을 골라 주세요." : "그 앞에 적은 가격선 " + hit.length + "개는 분할 앞 기준이라 차트의 가격과 맞지 않습니다.");
        splTurn(L, x => waitOf(s, x), plParse, 0, us()).moved.forEach(m => el(b, "p", "num slr", (m.t ? m.t + " " : "") + usd(m.a) + " → " + usd(m.b)));
      }
      const g = el(b, "div", "slg"); if (sure) btn(g, "분할 반영하기", "go", s); btn(g, "이미 맞게 적음", "ok", s);
    }
    if (hot) el(el(box, "div", "slb"), "p", "", s + " 은 주식 분할이 진행 중으로 보입니다. 분할 첫날 거래가 시작되면 여기서 가격선을 바로잡을 수 있습니다.");
    if (warn) el(box, "p", "", warn);
  }
  function btn(to, text, act, s) { const x = el(to, "button", "wbtn", text); x.type = "button"; x.dataset.spl = act; x.setAttribute("aria-label", s + " 가격선 " + text); }
  // 적고 pricelines.js 에 알린다(차트 · 목록 · 관심종목 줄이 함께 바뀐다)
  function save(s, list) {
    const m = lines(); if (list.length) m[s] = list; else delete m[s]; warn = ""; try { localStorage.setItem(PL_KEY, JSON.stringify(m)); } catch (e) { warn = "이 기기에 저장할 수 없어 바꾸지 못했습니다."; return false; }
    window.dispatchEvent(new StorageEvent("storage", { key: PL_KEY })); return true;
  }
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-spl]"); if (!b) return; const s = symNow(), L = lines()[s] || [], act = b.dataset.spl;
    if (act === "go") { const r = splTurn(L, x => waitOf(s, x), plParse, Date.now(), us()); if (r.moved.length && save(s, r.list)) done = { s, was: L, now: JSON.stringify(lines()[s] || []), say: r.moved.map(m => (m.t ? m.t + " " : "") + usd(m.a) + " → " + usd(m.b)).join(", ") + (r.lost ? ". 같은 가격이 된 선 " + r.lost + "개는 하나로 합쳤습니다." : "") }; }
    else if (act === "ok") { save(s, L.map(x => { const W = waitOf(s, x); return W.length ? Object.assign({}, x, { ok: W[W.length - 1].date }) : x; })); done = null; }
    else if (act === "undo" && done && done.s === s) { if (save(s, done.was)) done = null; }
    paint(); const f = box.querySelector("button"); if (f) f.focus({ preventScroll: true });
  });
  // 확인할 때가 된 종목만 받는다: 종목마다 가장 먼저 적은 선의 날부터 본다
  async function look() {
    if (busy || document.hidden) return; const M = lines(), day = us(), now = Date.now(), at = {};
    Object.keys(M).forEach(s => { const d = M[s].filter(x => x.at > 0).map(x => us(x.at)).sort()[0]; if (d && d < day && !(G[s] && G[s].from === d && now - G[s].at < (G[s].bad ? SPH_AGAIN : SPH_EVERY))) at[s] = d; }); if (!Object.keys(at).length) return;
    busy = true;
    try { const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null; if (!mcp) { if (!noMcp) { noMcp = splWhyNone(); painted = null; paint(); } return; } noMcp = ""; Object.assign(G, await window.sphScan(mcp, at, mine)); Object.keys(G).forEach(s => { if (!M[s]) delete G[s]; }); try { localStorage.setItem(SPL_GOT, JSON.stringify(G)); } catch (e) { /* 이 화면을 닫을 때까지만 기억 */ } }
    finally { busy = false; }
    window.dispatchEvent(new StorageEvent("storage", { key: PL_KEY }));
  }
  const tick = () => { try { if (done && JSON.stringify(lines()[done.s] || []) !== done.now) done = null; paint(); look().catch(() => {}); } catch (e) { /* 이 안내가 실패해도 가격선은 그대로 */ } };
  setInterval(() => { if (!document.hidden) tick(); }, 3000); setTimeout(tick, 1500);
  addEventListener("storage", e => { if (e.key === PL_KEY) setTimeout(() => { try { paint(); } catch (x) { /* 다음 확인 때 */ } }, 0); });
  document.addEventListener("books-ready", () => { try { window.dispatchEvent(new StorageEvent("storage", { key: PL_KEY })); } catch (e) { /* 다음 확인 때 */ } });
  if (typeof render === "function") { const r0 = render; render = function () { const v = r0.apply(this, arguments); try { paint(); } catch (e) { /* 다음 확인 때 */ } return v; }; }
})();
