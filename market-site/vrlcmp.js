// vrlcmp.js — 비교 탭 "요즘 흔들림" 표 (2026-12-23 개발 작업).
// 관심종목마다 요즘 얼마나 출렁이는지(최근 20·60거래일 하루 등락으로 잰 변동성)를 그 종목 자신의 예전과 견줘 한 표로 본다:
//   지금 값(연환산)과 하루로 바꾼 값 · 고른 기간(6개월·1년·전체) 가운데 값의 몇 배인지 · 그 기간에 지금보다 낮았던 날의 비율 · 한 달(21거래일) 전보다 얼마나 달라졌는지.
// 머리글을 누르면 그 값 순으로 줄을 세운다(좋고 나쁨의 순위가 아님).
// 계산은 차트 탭 "요즘 흔들림, 예전과 견주면" 칸과 같은 함수(volroll.js vrlCalc) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터·db 는 부르지 않는다.
// 변동성은 출렁인 크기일 뿐 방향이 없다. 지난 기록을 다시 잰 것일 뿐 — 신호·확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// volroll.js·compare.js(cmpScope*·cmpColor·cddGoTo)·macdcmp.js 다음에 불러온다. vrcPick·vrcRow·vrcSort·vrcCount 는 node 로 테스트할 수 있다.
const VRC_KEYS = ["order", "now", "times", "lowPct", "diff"], VRC_KEY = "cmp-vrl", VRC_WINS = [20, 60], VRC_SPANS = [[126, "6개월"], [252, "1년"], [0, "전체"]], VRC_BIG = 1.05, VRC_SMALL = 0.95;   // 큼·작음 기준은 volroll.js 의 "요즘이 더 크게·잠잠" 문장과 같다
// 저장된 글자("창|기간") 또는 버튼 값 → {win, span}. 모르는 값은 20일 · 1년
function vrcPick(win, span) {
  if (typeof win === "string" && span === undefined) { const m = /^(\d+)\|(\d+)$/.exec(win); win = m ? m[1] : null; span = m ? m[2] : null; }
  const ok = v => v !== null && v !== "" && v !== undefined, w = Number(win), s = Number(span);
  return { win: ok(win) && VRC_WINS.includes(w) ? w : 20, span: ok(span) && VRC_SPANS.some(x => x[0] === s) ? s : 252 };
}
// T = vrlCalc(rows, win, span) 결과 → 표 한 줄. 잰 날이 모자라면(T.ok 아님) 값은 모두 null
//   now = 지금 변동성(연환산 %) · day = 하루로 바꾼 값 · med = 기간 가운데 값 · times = now ÷ med
//   below·others = 마지막 날을 뺀 날 가운데 지금보다 낮았던 날 수와 전체 · lowPct = 그 비율(%)
//   agoV·agoD = 21거래일 전 값과 날짜 · diff = now − agoV(%p) · atHi·atLo = 마지막 날이 그 기간에서 가장 높은·낮은 날인지
function vrcRow(sym, T) {
  const r = { sym, ok: !!(T && T.ok), n: T ? T.n : 0, days: T && !T.ok ? T.days : null, full: false, from: null, to: null, now: null, day: null, med: null, times: null,
    below: null, others: null, lowPct: null, agoV: null, agoD: null, diff: null, hi: null, lo: null, atHi: false, atLo: false };
  if (!r.ok) return r;
  r.full = !T.span || T.full; r.from = T.from; r.to = T.to; r.now = T.now; r.day = T.day; r.med = T.med; r.times = T.times;
  r.below = T.below; r.others = T.others; r.lowPct = T.others > 0 ? T.below / T.others * 100 : null;
  if (T.ago) { r.agoV = T.ago.v; r.agoD = T.ago.d; r.diff = T.ago.diff; }
  r.hi = T.hi; r.lo = T.lo; r.atHi = T.hi.ago === 0; r.atLo = T.lo.ago === 0;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function vrcSort(rows, key, dir) {
  if (key === "order" || VRC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 요약: 지금 값이 가장 낮은·높은 종목(같은 값이면 내 순서에서 앞선 종목), 마지막 거래일이 가장 늦은 날(k)인 종목만 세어
// 가운데 값보다 큰(big, VRC_BIG 배 이상)·작은(small, VRC_SMALL 배 이하)·비슷한(same) 종목, 마지막 날이 그 기간에서 가장 높은(top)·낮은(bottom) 종목,
// 마지막 거래일이 다른 종목(odd), 기록이 모자란 종목(few)
function vrcCount(rows) {
  const L = rows.filter(x => x.ok), k = L.map(x => x.to).sort().pop() || null, S = L.filter(x => x.to === k && x.times != null), pick = f => S.filter(f).map(x => x.sym);
  let lo = null, hi = null; L.forEach(x => { if (!lo || x.now < lo.now) lo = x; if (!hi || x.now > hi.now) hi = x; });
  return { n: L.length, k, day: S.length, lo, hi, big: pick(x => x.times >= VRC_BIG), small: pick(x => x.times <= VRC_SMALL), same: pick(x => x.times > VRC_SMALL && x.times < VRC_BIG),
    top: pick(x => x.atHi), bottom: pick(x => x.atLo), odd: L.filter(x => x.to !== k).map(x => x.sym), few: rows.filter(x => !x.ok).map(x => x.sym) };
}
// 2026-12-30 19:50 개발 작업: 표 내보내기(cmpexport.js kind "vrc")에 넘길 줄 — vrcRow 결과(volroll.js vrlCalc 셈)에서 값만 옮긴다(새 계산 없음). 잰 날이 모자란 줄(ok 아님)은 값이 모두 null.
// odd = 마지막 거래일이 표의 가장 늦은 날(k)과 다름(화면 요약 "큰·작은" 셈에서 빠지는 종목)
const VRC_COLS = { now: "지금 변동성", times: "평소의 몇 배", lowPct: "지금보다 낮았던 날", diff: "한 달 전보다" };
function vrcPack(x, k) {
  const ok = !!x.ok;
  return { sym: x.sym, ok, n: x.n, days: x.days, full: ok ? x.full : null, from: x.from, to: x.to, now: x.now, day: x.day, med: x.med, times: x.times,
    below: x.below, others: x.others, lowPct: x.lowPct, agoV: x.agoV, agoD: x.agoD, diff: x.diff,
    hiV: ok && x.hi ? x.hi.v : null, hiD: ok && x.hi ? x.hi.d : null, loV: ok && x.lo ? x.lo.v : null, loD: ok && x.lo ? x.lo.d : null,
    atHi: ok ? x.atHi : null, atLo: ok ? x.atLo : null, odd: !!(ok && k && x.to !== k) };
}
if (typeof module !== "undefined") module.exports = { VRC_KEYS, VRC_WINS, VRC_SPANS, VRC_BIG, VRC_SMALL, VRC_COLS, vrcPick, vrcRow, vrcSort, vrcCount, vrcPack };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S = { key: "order", dir: -1, win: 20, span: 252 };
  try { const p = vrcPick(localStorage.getItem(VRC_KEY) || ""); S.win = p.win; S.span = p.span; } catch (e) { /* 기본 20일 · 1년 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const n0 = v => Math.round(v).toLocaleString("en-US"), n1 = v => v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pp = v => (v == null ? "–" : Math.abs(v) < 0.5 ? "같음" : (v < 0 ? "\u2212" : "+") + n0(Math.abs(v)) + "%p");
  const names = L => (L.length ? "(" + L.join("·") + ")" : ""), spanName = v => (VRC_SPANS.find(x => x[0] === v) || VRC_SPANS[1])[1];
  function box() {
    let b = $id("cmpVrlBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpVrlBox"; b.setAttribute("aria-label", "요즘 흔들림 견주기");
      const st = make("style"), T = "#cmpVrlTable";
      st.textContent = "#cmpVrlBox{display:flex;flex-direction:column;gap:10px}#cmpVrlBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpVrlBox .vrcsegs{display:flex;flex-wrap:wrap;gap:8px}#cmpVrlBox .vrcsegs .seg{align-self:flex-start;flex-wrap:wrap}#cmpVrlBox .vrcsegs .seg button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:21%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 0 12px}" + T + " tbody th small{display:block;padding:0 2px 9px 29px;font-size:10.5px;font-weight:400;color:var(--muted);text-align:left}" + T + " tbody th small.vrcpart{color:var(--ma5)}"
        + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}"
        + T + " td small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.4;white-space:normal;word-break:keep-all}" + T + " td small.vrcpart," + T + " td small.vrcedge{color:var(--ma5)}"
        + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " tbody th small{padding-left:22px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:10px}" + T + " thead th button{padding-right:4px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "요즘 흔들림 (지난 기록)", "dsh"));
      const segs = make("div", null, "vrcsegs");
      const g1 = make("div", null, "seg"); g1.id = "cmpVrlWin"; g1.setAttribute("role", "group"); g1.setAttribute("aria-label", "변동성을 재는 날 수");
      VRC_WINS.forEach(v => { const x = make("button", "최근 " + v + "일로"); x.type = "button"; x.dataset.vrcw = String(v); g1.appendChild(x); }); segs.appendChild(g1);
      const g2 = make("div", null, "seg"); g2.id = "cmpVrlSpan"; g2.setAttribute("role", "group"); g2.setAttribute("aria-label", "견줄 기간");
      VRC_SPANS.forEach(([v, t]) => { const x = make("button", t); x.type = "button"; x.dataset.vrcn = String(v); g2.appendChild(x); }); segs.appendChild(g2);
      b.appendChild(segs);
      b.appendChild(cmpScopeSeg("cmpVrlScope", "요즘 흔들림"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpVrlSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpVrlTable"; put("div", "cmpVrlWrap", "tbl").appendChild(t);
      put("p", "cmpVrlFoot", "foot");
      b.addEventListener("click", e => {
        const w = e.target.closest("button[data-vrcw]"), v = e.target.closest("button[data-vrcn]"), s = e.target.closest("button[data-vrcs]"), o = e.target.closest("button[data-vrco]");
        if (w) { setPick(w.dataset.vrcw, S.span); paint(); const f = b.querySelector('[data-vrcw="' + S.win + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (v) { setPick(S.win, v.dataset.vrcn); paint(); const f = b.querySelector('[data-vrcn="' + S.span + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.vrcs; if (k !== "order" && S.key === k) S.dir *= -1; else { S.key = k; S.dir = -1; } paint(); const f = b.querySelector('[data-vrcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.vrco);
      });
    }
    const a = ["cmpMcxBox", "cmpDrgBox", "cmpWkyBox", "cmpYtdBox", "cmpZonBox", "cmpFinBox", "cmpMixBox", "cmpHoldBox", "cmpHilBox", "cmpVspBox", "cmpMavBox", "cmpGapBox", "cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function setPick(win, span) { const p = vrcPick(win, span); if (p.win === S.win && p.span === S.span) return; S.win = p.win; S.span = p.span; try { localStorage.setItem(VRC_KEY, p.win + "|" + p.span); } catch (e) { /* 기억만 못 함 */ } }
  function head(t, cols) {
    const hr = make("tr");
    cols.forEach(h => { const th = make("th"), bt = make("button"), on = S.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.vrcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + (h[2] || "") + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); return t.appendChild(make("tbody"));
  }
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("vrc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const vrcSortName = () => (S.key === "order" || !VRC_COLS[S.key] ? "내 순서" : VRC_COLS[S.key] + (S.dir < 0 ? " 높은 순" : " 낮은 순"));
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof vrlCalc !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpVrlWin button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.vrcw === S.win)));
    document.querySelectorAll("#cmpVrlSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.vrcn === S.span)));
    const t = $id("cmpVrlTable"), sum = $id("cmpVrlSum"), wrap = $id("cmpVrlWrap"), foot = $id("cmpVrlFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const rows = syms.map(s => vrcRow(s, vrlCalc(books[s].rows, S.win, S.span))), C = vrcCount(rows), sp = spanName(S.span);
    wrap.hidden = false; t.setAttribute("aria-label", "종목별 지금 변동성, 기간 가운데 값의 몇 배인지, 지금보다 낮았던 날의 비율, 한 달 전과의 차이");
    const cols = [["order", "종목", "잰 날"], ["now", "지금", "연환산"], ["times", "평소의", "몇 배"], ["lowPct", "낮았던 날", "지금보다"], ["diff", "한 달 전보다", "%p"]];
    const tb = head(t, cols), sorted = vrcSort(rows, S.key, S.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.vrco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      th.appendChild(make("small", x.n + "일", x.ok && !x.full ? "vrcpart" : ""));
      if (!x.ok) { const td = make("td", "저장된 일봉이 " + x.days + "거래일이라 " + S.win + "일 변동성을 잰 날이 " + x.n + "일뿐(" + VRL_MIN + "일 이상일 때 견줍니다)", "soft"); td.colSpan = cols.length - 1; tr.appendChild(td); return; }
      const off = x.to !== C.k;
      const a = make("td", n0(x.now) + "%", "num"); a.appendChild(make("small", (off ? ymd(x.to) + " · " : "") + "하루 ±" + n1(x.day) + "%", off ? "vrcpart" : "")); a.title = x.to + "까지 최근 " + S.win + "거래일로 잰 값 · 연 " + x.now.toFixed(2) + "%"; tr.appendChild(a);
      const m = make("td", x.times == null ? "–" : x.times.toFixed(1) + "배", "num"); m.appendChild(make("small", "가운데 " + n0(x.med) + "%"));
      if (x.atHi || x.atLo) m.appendChild(make("small", x.atHi ? "기간 최고" : "기간 최저", "vrcedge"));
      m.title = ymd(x.from) + " ~ " + ymd(x.to) + " 가장 높음 " + ymd(x.hi.d) + " 연 " + n0(x.hi.v) + "% · 가장 낮음 " + ymd(x.lo.d) + " 연 " + n0(x.lo.v) + "%"; tr.appendChild(m);
      const l = make("td", x.lowPct == null ? "–" : Math.round(x.lowPct) + "%", "num"); l.appendChild(make("small", x.below + "/" + x.others + "일")); tr.appendChild(l);
      const d = make("td", pp(x.diff), "num"); d.appendChild(make("small", x.agoV == null ? "한 달 전 값 없음" : "그때 " + n0(x.agoV) + "%")); if (x.agoD) d.title = x.agoD + " 연 " + x.agoV.toFixed(2) + "% → " + x.to + " 연 " + x.now.toFixed(2) + "%"; tr.appendChild(d);
    });
    if (!C.n) sum.textContent = "변동성을 잰 날이 " + VRL_MIN + "일 이상인 종목이 없습니다.";
    else sum.textContent = "지금 변동성(최근 " + S.win + "일, 연환산)은 " + (C.lo.sym === C.hi.sym ? C.lo.sym + " " + n0(C.lo.now) + "%" : C.lo.sym + " " + n0(C.lo.now) + "% ~ " + C.hi.sym + " " + n0(C.hi.now) + "%") + ". "
      + (C.day ? "마지막 거래일(" + ymd(C.k) + ") 기준 자기 " + sp + " 가운데 값보다 큰 종목 " + C.big.length + "개" + names(C.big) + " · 작은 종목 " + C.small.length + "개" + names(C.small) + (C.same.length ? " · 비슷한 종목 " + C.same.length + "개" + names(C.same) : "") + " / " + C.day + "개."
        + (C.top.length ? " 그 기간에서 지금이 가장 높은 종목: " + C.top.join("·") + "." : "") + (C.bottom.length ? " 가장 낮은 종목: " + C.bottom.join("·") + "." : "") : "")
      + (C.odd.length ? " 마지막 거래일이 다른 종목(" + C.odd.join("·") + ")은 이 셈에서 뺐습니다." : "") + (C.few.length ? " 기록이 모자란 종목: " + C.few.join("·") + "." : "");
    foot.textContent = "지금 = 마지막 거래일까지 최근 " + S.win + "거래일 하루 등락(종가 ÷ 전날 종가 − 1)의 표준편차 × √252(연환산), 아래 작은 글씨 = 하루로 바꾼 표준편차. "
      + "평소의 몇 배 = 지금 ÷ 고른 기간(" + sp + (S.span ? " = 잰 값 최근 " + S.span + "개" : " = 잰 값 전부") + ")에 날마다 같은 방법으로 잰 값의 가운데 값 — " + VRC_BIG + "배 이상을 \"큰\", " + VRC_SMALL + "배 이하를 \"작은\" 종목으로 셉니다(차트 탭 칸의 문장과 같은 기준). 아래 작은 글씨 \"가운데\" = 그 가운데 값, 마지막 날이 그 기간에서 가장 높거나 낮으면 노란 글씨로 \"기간 최고\"·\"기간 최저\". "
      + "낮았던 날 = 마지막 날을 뺀 날 가운데 지금보다 값이 낮았던 날의 비율(아래 = 날 수) — 이웃한 날의 값은 같은 날들을 대부분 함께 써서 서로 독립이 아니므로 확률로 읽지 않습니다. "
      + "한 달 전보다 = 지금 − " + VRL_AGO + "거래일 전 값(%p, 0.5%p 미만은 \"같음\"). "
      + "종목 아래 날 수가 노랗게 적힌 종목은 기록이 고른 기간보다 짧아 지나온 시기가 다릅니다. 칸을 길게 누르거나 마우스를 올리면 소수 둘째 자리 값과 가장 높았던·낮았던 날이 보입니다. "
      + "변동성은 출렁인 크기일 뿐 오르내린 방향을 담지 않고, 종가만 보아 장중 움직임은 빠집니다. 레버리지 ETF 는 따라가는 지수보다 값이 크게 나옵니다. 차트 탭 \"흔들림\" 칸과 같은 계산입니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영)이라 받아 둔 지금 가격은 넣지 않았습니다. 종목끼리 같이 움직여 \"N개\"는 서로 독립인 셈이 아닙니다. "
      + "머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 다시 잰 것일 뿐 앞으로 얼마나 출렁일지를 뜻하지 않으며 매수·매도 추천이 아닙니다.";
    give({ scope: cmpScopeName(), sort: vrcSortName(), rows: sorted.map(x => vrcPack(x, C.k)),
      vrc: { win: S.win, span: S.span, spanName: sp, min: typeof VRL_MIN !== "undefined" ? VRL_MIN : null, ago: typeof VRL_AGO !== "undefined" ? VRL_AGO : 21, big: VRC_BIG, small: VRC_SMALL, k: C.k, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartVrlGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setPick(go.dataset.w, go.dataset.n); showTab("compare"); cddGoTo("cmpVrlBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 09:31: 종목 이름을 누를 때 표의 창 · 기간을 차트 칸에도(cmpgo.js CGO_PRE → volroll.js vrlSetPick)
  window.vrcGoPre = () => { if (typeof window.vrlSetPick === "function") window.vrlSetPick(S.win, S.span); };
})();
