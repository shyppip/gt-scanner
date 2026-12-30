// weekcmp.js — 비교 탭 "한 주 단위" 표 (2026-12-23 개발 작업).
// 관심종목마다 ① "주마다" 보기: 최근 네 주(달력의 월~금)의 한 주 등락을 같은 주끼리 나란히 놓고,
// ② "평소와 견주면" 보기: 마지막 끝난 주 등락 · 그 종목의 평소 한 주(최근 1년 등락 크기의 가운데 값)와 그 몇 배였는지 · 최근 1년 오른 주·내린 주 수를 한 표로 견준다.
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "한 주 단위로 보면" 칸과 같은 함수(weekret.js wkyWeeks·wkyCalc) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 끝나지 않은 주(금요일 종가가 아직 없는 마지막 주)는 "진행 중"으로 따로 적고 "모두 오른 주" 셈·평소 한 주 셈에 넣지 않는다.
// 지난 기록을 센 것일 뿐 — 다음 주의 방향·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// weekret.js·compare.js(cmpScope*·cmpColor·cddGoTo)·ytdcmp.js 다음에 불러온다. wycKeys·wycRow·wycSort·wycCount·wycUCount 는 node 로 테스트할 수 있다.
const WYC_KEYS = ["order", "w0", "w1", "w2", "w3", "last", "amed", "up"], WYC_VKEY = "cmp-wky-view", WYC_VIEWS = [["주마다", "w"], ["평소와 견주면", "u"]], WYC_NW = 4, WYC_SPAN = 52, WYC_BIG = 2, WYC_EPS = 0.05;
// 마지막 주의 월요일("2026-12-14")에서 거꾸로 n주 → 오래된 주가 앞 ["2026-11-23", …, "2026-12-14"]
function wycKeys(last, n) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(last || ""))) return [];
  const t = new Date(last + "T00:00:00Z"), out = []; if (isNaN(t)) return [];
  for (let i = 0; i < n; i++) { out.unshift(t.toISOString().slice(0, 10)); t.setUTCDate(t.getUTCDate() - 7); }
  return out;
}
// W = wkyWeeks 결과, T = wkyCalc(rows, WYC_SPAN) 결과, keys = 볼 주들(월요일) → 표 한 줄
// w[i] = 그 주 묶음(없으면 null), w0… = 그 주 등락(앞 주가 없는 저장 첫 주는 null). last·amed·times·up 은 끝난 주가 모자라면(T.ok 아님) null
function wycRow(sym, W, T, keys) {
  const L = Array.isArray(W) ? W : [], r = { sym, ok: L.length > 0, to: L.length ? L[L.length - 1].d : null, w: [], u: !!(T && T.ok), n: T ? T.n : 0, last: null, lastW: null, amed: null, times: null, up: null, upN: null, downN: null, run: 0, dir: 0 };
  (keys || []).forEach((k, i) => { const p = L.find(x => x.k === k) || null; r.w.push(p); r["w" + i] = p && p.r != null ? p.r : null; });
  if (r.u) { r.last = T.last.r; r.lastW = T.last; r.amed = T.amed; r.times = T.times; r.upN = T.up; r.downN = T.down; r.up = T.up / T.n * 100; r.run = T.run; r.dir = T.dir; }
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function wycSort(rows, key, dir) {
  if (key === "order" || WYC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// "주마다" 보기 요약: 주 칸마다 오른·내린 종목 수(화면에 0.0% 로 보이는 값은 어느 쪽에도 안 셈),
// 그리고 마지막 칸을 뺀 앞 주들이 모두 끝난 주로 저장된 종목 가운데 그 주들에 모두 오른·모두 내린 종목
function wycCount(rows, nw) {
  const cols = []; for (let i = 0; i < nw; i++) { const L = rows.filter(x => x["w" + i] != null); cols.push({ n: L.length, up: L.filter(x => x["w" + i] > WYC_EPS).length, down: L.filter(x => x["w" + i] < -WYC_EPS).length }); }
  const full = rows.filter(x => { for (let i = 0; i < nw - 1; i++) { const p = x.w[i]; if (!p || p.r == null || !p.done) return false; } return nw > 1; });
  const every = f => full.filter(x => { for (let i = 0; i < nw - 1; i++) if (!f(x["w" + i])) return false; return true; }).map(x => x.sym);
  return { cols, full: full.length, allUp: every(v => v > WYC_EPS), allDown: every(v => v < -WYC_EPS) };
}
// "평소와 견주면" 보기 요약: 마지막 끝난 주가 가장 늦은 주(k)인 종목만 세어 오른·내린 수, 평소 한 주의 WYC_BIG 배 이상 움직인 종목, 마지막 끝난 주가 다른 종목(odd), 끝난 주가 모자란 종목(few)
function wycUCount(rows) {
  const L = rows.filter(x => x.u), k = L.map(x => x.lastW.k).sort().pop() || null, S = L.filter(x => x.lastW.k === k);
  return { n: S.length, k, w: S.length ? S[0].lastW : null, up: S.filter(x => x.last > WYC_EPS).length, down: S.filter(x => x.last < -WYC_EPS).length,
    big: S.filter(x => x.times != null && x.times >= WYC_BIG).map(x => x.sym), odd: L.filter(x => x.lastW.k !== k).map(x => x.sym), few: rows.filter(x => x.ok && !x.u).map(x => x.sym) };
}
// 2026-12-30 18:31 개발 작업: 내보내기(cmpexport.js kind "wyc")에 넘길 값만 옮긴다 — 계산 없음. 등락은 %
function wycPack(x) {
  const W = p => (p ? { k: p.k, d0: p.d0, d: p.d, r: p.r, done: !!p.done, days: p.days } : null), L = x.lastW;
  return { sym: x.sym, date: x.to || null, ok: !!x.ok, w: (x.w || []).map(W), u: !!x.u, n: x.n,
    last: x.u ? x.last : null, lastW: x.u && L ? { k: L.k, d0: L.d0, d: L.d, days: L.days } : null, amed: x.u ? x.amed : null, times: x.u ? x.times : null,
    upN: x.u ? x.upN : null, downN: x.u ? x.downN : null, run: x.u ? x.run : 0, dir: x.u ? x.dir : 0 };
}
if (typeof module !== "undefined") module.exports = { WYC_KEYS, WYC_VIEWS, WYC_NW, WYC_SPAN, WYC_BIG, wycKeys, wycRow, wycSort, wycCount, wycUCount, wycPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, view: "w" };
  try { const v = localStorage.getItem(WYC_VKEY); if (WYC_VIEWS.some(x => x[1] === v)) S.view = v; } catch (e) { /* 기본 "주마다" */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/"), md = d => +d.slice(5, 7) + "/" + +d.slice(8, 10);
  const n1 = v => Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = v => (v == null ? "–" : (Math.abs(v) < WYC_EPS ? "" : v < 0 ? "\u2212" : "+") + n1(v) + "%"), size = v => (v == null ? "–" : "±" + n1(v) + "%");
  const tone = v => (v == null || Math.abs(v) < WYC_EPS ? "" : v > 0 ? "up" : "down"), names = L => (L.length ? "(" + L.join("·") + ")" : "");
  const wk = w => md(w.d0) + "~" + md(w.d), usd = v => "$" + v.toFixed(2);
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("wyc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const WYC_UNAME = { last: "마지막 끝난 주", amed: "평소 한 주 크기", up: "오른 주 비율" };
  const wycSortName = keys => (S.key === "order" ? "내 순서" : (S.key.charAt(0) === "w" ? md((keys || [])[+S.key.slice(1)] || "0000-00-00") + " 주" : WYC_UNAME[S.key] || S.key) + " " + (S.dir < 0 ? "높은 순" : "낮은 순"));
  function box() {
    let b = $id("cmpWkyBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpWkyBox"; b.setAttribute("aria-label", "한 주 단위 등락 견주기");
      const st = make("style"), T = "#cmpWkyTable";
      st.textContent = "#cmpWkyBox{display:flex;flex-direction:column;gap:10px}#cmpWkyBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpWkyView{align-self:flex-start;flex-wrap:wrap}#cmpWkyView button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:20%}" + T + ".wycu thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th button small.wyclive{color:var(--ma5)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + ".wycu td{font-size:13px;padding-right:8px}" + T + ".wycu thead th button{padding-right:8px}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.wycpart{color:var(--ma5)}"
        + T + " td.wycno{color:var(--muted)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + ".wycu td{font-size:12px;padding-right:5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "한 주 단위 (지난 기록)", "dsh"));
      const g = make("div", null, "seg"); g.id = "cmpWkyView"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "볼 것");
      WYC_VIEWS.forEach(([t, v]) => { const x = make("button", t); x.type = "button"; x.dataset.wycv = v; g.appendChild(x); }); b.appendChild(g);
      b.appendChild(cmpScopeSeg("cmpWkyScope", "한 주 단위"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpWkySum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpWkyTable"; put("div", "cmpWkyWrap", "tbl").appendChild(t);
      put("p", "cmpWkyFoot", "foot");
      b.addEventListener("click", e => {
        const v = e.target.closest("button[data-wycv]"), s = e.target.closest("button[data-wycs]"), o = e.target.closest("button[data-wyco]");
        if (v) { setView(v.dataset.wycv); paint(); const f = b.querySelector('[data-wycv="' + S.view + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.wycs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-wycs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.wyco);
      });
    }
    const a = ["cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function setView(v) { if (!WYC_VIEWS.some(x => x[1] === v) || v === S.view) return; S.view = v; S.key = "order"; S.dir = -1; try { localStorage.setItem(WYC_VKEY, v); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.wycs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2], h[3] || ""));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  function line(tb, x) {
    const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.wyco = x.sym;
    const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
    return tr;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof wkyCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpWkyView button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.wycv === S.view)));
    const t = $id("cmpWkyTable"), sum = $id("cmpWkySum"), wrap = $id("cmpWkyWrap"), foot = $id("cmpWkyFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true; t.className = S.view === "u" ? "wycu" : "";
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const W = {}; syms.forEach(s => { W[s] = wkyWeeks(books[s].rows); });
    const last = syms.filter(s => W[s].length).map(s => W[s][W[s].length - 1].d).sort().pop();
    if (!last) { sum.textContent = "저장 일봉이 없어 셀 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const keys = wycKeys(wkyMonday(last).k, WYC_NW), rows = syms.map(s => wycRow(s, W[s], wkyCalc(books[s].rows, WYC_SPAN), keys)), odd = rows.filter(x => x.to && x.to !== last);
    const price = "가격: 저장된 확정 일봉 종가(분할 조정, 배당 미반영)라 받아 둔 지금 가격은 넣지 않았습니다. 달러 기준이며 환율·수수료·세금은 넣지 않았습니다. ";
    const tail = "종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 다음 주의 방향을 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    const oddNote = odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "";
    wrap.hidden = false;
    if (S.view === "w") {
      // 맨 오른쪽 주가 끝났는지는 마지막 시세일이 가장 늦은 종목의 그 주로 본다
      const ref = rows.find(x => x.to === last), lw = ref ? ref.w[keys.length - 1] : null, live = !(lw && lw.done);
      t.setAttribute("aria-label", "종목별 최근 " + keys.length + "주의 한 주 등락");
      const cols = [["order", "종목", ""]].concat(keys.map((k, i) => ["w" + i, md(k) + " 주", i === keys.length - 1 ? (live ? "진행 중" : "끝난 주") : "", i === keys.length - 1 && live ? "wyclive" : ""]));
      const tb = head(t, cols), sorted = wycSort(rows, S.key, S.dir);
      sorted.forEach(x => {
        const tr = line(tb, x);
        if (!x.ok) { const td = make("td", "저장 일봉이 없어 셀 수 없음", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
        x.w.forEach(p => {
          if (!p || p.r == null) { const td = make("td", "–", "num wycno"); td.appendChild(make("small", p ? "앞 주 없음" : "기록 없음")); tr.appendChild(td); return; }
          const td = make("td", pct(p.r), "num " + tone(p.r));
          if (!p.done) td.appendChild(make("small", md(p.d) + " 까지", "wycpart")); else if (p.days < 5) td.appendChild(make("small", "거래일 " + p.days + "일"));
          td.title = usd(p.prev) + " → " + usd(p.c) + " (" + p.d + ") · " + wk(p) + " · 거래일 " + p.days + "일"; tr.appendChild(td);
        });
      });
      const C = wycCount(rows, keys.length), L = C.cols[keys.length - 1], prevN = keys.length - 1;
      sum.textContent = md(keys[prevN]) + " 주(" + ymd(last) + " 종가까지" + (live ? ", 진행 중" : "") + ") 오른 종목 " + L.up + "개 · 내린 종목 " + L.down + "개 / " + L.n + "개. "
        + (C.full ? "앞선 " + prevN + "주(" + md(keys[0]) + " 주 ~ " + md(keys[prevN - 1]) + " 주)가 모두 저장된 " + C.full + "개 가운데 " + prevN + "주 모두 오른 종목 " + C.allUp.length + "개" + names(C.allUp) + " · 모두 내린 종목 " + C.allDown.length + "개" + names(C.allDown) + "."
          : "앞선 " + prevN + "주가 모두 저장된 종목이 없습니다.");
      foot.textContent = oddNote
        + "한 주 = 달력의 월~금, 머리글 날짜 = 그 주 월요일. 한 주 등락 = 그 주 마지막 거래일 종가 ÷ 바로 앞 주 마지막 거래일 종가 − 1. "
        + "\"진행 중\"·\"까지\"가 붙은 칸은 금요일 종가가 아직 저장되지 않은 주라 한 주가 다 지난 값이 아닙니다(요약의 \"모두 오른\" 셈에 넣지 않음). \"거래일 N일\"은 휴장이 끼어 5일보다 짧았던 주입니다. "
        + "칸을 길게 누르거나 마우스를 올리면 가격·날짜·거래일 수가 보입니다. 레버리지 ETF 는 따라가는 지수보다 크게 나옵니다. 차트 탭 \"주간\" 칸과 같은 계산입니다. "
        + price + "주가 " + keys.length + "개뿐이라 표본이 매우 적고, " + tail;
      give({ scope: cmpScopeName(), sort: wycSortName(keys), rows: sorted.map(wycPack), wyc: { view: "w", keys, live, last, sum: sum.textContent, eps: WYC_EPS } });
      return;
    }
    // 평소와 견주면
    const U = wycUCount(rows);
    t.setAttribute("aria-label", "종목별 마지막 끝난 주 등락, 평소 한 주 등락 크기, 최근 1년 오른 주와 내린 주 수");
    const cols = [["order", "종목", ""], ["last", "마지막 끝난 주", U.w ? wk(U.w) : ""], ["amed", "평소 한 주", "크기 가운데 값"], ["up", "오른 주", "최근 1년"]];
    const tb = head(t, cols), sorted = wycSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = line(tb, x);
      if (!x.u) { const td = make("td", x.ok ? "끝난 주가 " + x.n + "주뿐이라 세지 않음(" + WKY_MIN + "주 이상일 때 셉니다)" : "저장 일봉이 없어 셀 수 없음", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const off = x.lastW.k !== U.k, a = make("td", pct(x.last), "num " + tone(x.last));
      a.appendChild(make("small", off ? wk(x.lastW) + " 주" : x.dir ? x.run + "주째 " + (x.dir > 0 ? "오름" : "내림") : "제자리", off ? "wycpart" : ""));
      a.title = usd(x.lastW.prev) + " → " + usd(x.lastW.c) + " (" + x.lastW.d + ") · " + wk(x.lastW) + " · 거래일 " + x.lastW.days + "일"; tr.appendChild(a);
      const m = make("td", size(x.amed), "num"); m.appendChild(make("small", x.times == null ? "–" : "마지막 주는 " + x.times.toFixed(1) + "배")); tr.appendChild(m);
      const u = make("td", x.upN + "주", "num"); u.appendChild(make("small", "내린 " + x.downN + " / " + x.n + "주", x.n < WYC_SPAN ? "wycpart" : "")); tr.appendChild(u);
    });
    if (!U.n) sum.textContent = "끝난 주가 " + WKY_MIN + "주 이상 저장된 종목이 없습니다.";
    else sum.textContent = "마지막 끝난 주(" + wk(U.w) + ") 오른 종목 " + U.up + "개 · 내린 종목 " + U.down + "개 / " + U.n + "개. 그 주에 평소 한 주의 " + WYC_BIG + "배 이상 움직인 종목 " + U.big.length + "개" + names(U.big) + "."
      + (U.odd.length ? " 마지막 끝난 주가 다른 종목(" + U.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (U.few.length ? " 끝난 주가 모자란 종목: " + U.few.join("·") + "." : "");
    foot.textContent = oddNote
      + "한 주 = 달력의 월~금, 한 주 등락 = 그 주 마지막 거래일 종가 ÷ 바로 앞 주 마지막 거래일 종가 − 1. 금요일 종가가 저장돼 있거나 그 뒤의 주가 저장된 주만 \"끝난 주\"로 세며, 진행 중인 주는 넣지 않았습니다. "
      + "평소 한 주 = 최근 1년(끝난 주 " + WYC_SPAN + "개까지) 한 주 등락의 오름·내림 구분 없는 크기 가운데 값, \"몇 배\" = 마지막 끝난 주 크기 ÷ 평소 한 주. \"N주째\" = 마지막 끝난 주와 같은 방향으로 이어진 주 수. "
      + "오른 주·내린 주 수는 그 기간에 주가가 전체로 올랐는지 내렸는지를 따라가며 확률이 아닙니다. 주 수가 노랗게 적힌 종목은 기록이 1년보다 짧아 지나온 시기가 다릅니다. "
      + "칸을 길게 누르거나 마우스를 올리면 가격과 날짜가 보입니다. 레버리지 ETF 는 따라가는 지수보다 크게 나옵니다. 차트 탭 \"주간\" 칸(기간 1년)과 같은 계산입니다. " + price + tail;
    give({ scope: cmpScopeName(), sort: wycSortName(keys), rows: sorted.map(wycPack), wyc: { view: "u", keys, last, k: U.k, span: WYC_SPAN, big: WYC_BIG, min: WKY_MIN, sum: sum.textContent, eps: WYC_EPS } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return;
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (e.target.closest("#chartWkyGo")) { showTab("compare"); cddGoTo("cmpWkyBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:51: cmpgo.js 가 종목 이름을 눌러 차트 칸으로 보내기 직전에 부름 — 이 표의 기간(최근 1년, WYC_SPAN 주)을 짝 칸에도 맞춘다(없으면 맞춤만 빠짐)
  window.wycGoPre = () => { if (typeof window.wkySetSpan === "function") window.wkySetSpan(WYC_SPAN); };
})();
