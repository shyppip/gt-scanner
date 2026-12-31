// gapcmp.js — 비교 탭 "밤사이 · 장중" 표 (2026-12-22 개발 작업).
// 관심종목마다 기간 누적 등락을 밤사이 몫(전일 종가 → 시가)과 장중 몫(시가 → 종가)으로 나눠 한 표로 견주고, 1% 이상 갭 상승·하락이 그날 메워진 비율을 함께 보인다.
// 계산은 차트 탭 "밤사이 갭 · 갭 메움" 칸과 같은 gpsDays·gpsStats(gap.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터는 부르지 않는다.
// 지난 기록을 나눠 센 것일 뿐 — 다음 날 갭·메움의 확률·예측·점수·매수·매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-31 15:50(개발 작업, 후보 1 국면별 결과 — 15:31 회차 남은 일): "큰 갭 메움을 셀 날" 고르기 — 모든 날 / 앞 거래일 SPY 200일선 위 / 아래.
//   두 "그날 메움" 칸만 그 장세의 갭 날로 다시 센다(gap.js gpsRegime 과 같은 셈, 차트 탭 "시장 장세별로 나눠 보면"과 값이 같음). 밤사이 · 장중 · 전체 몫은 늘 모든 날.
//   SPY 는 nextday.js 가 읽는 data/SPY.csv(NXDS.spy) · volside.js vsdMktPick, 못 읽으면 QQQ. 셈 바꾸기는 gpcRegS(node 테스트 가능).
// gap.js·compare.js(cmpScope*·cddGoTo)·wkdcmp.js 다음에 불러온다. gpcRow·gpcSort·gpcCount 는 node 로 테스트할 수 있다.
const GPC_KEYS = ["order", "night", "inday", "total", "fu", "fd"];
// S = gpsStats 결과 또는 null(표본 부족), days = 센 거래일 수
function gpcRow(sym, S, days) {
  const r = { sym, days, S, night: null, inday: null, total: null, fu: null, fd: null };
  if (!S) return r;
  r.night = S.night; r.inday = S.inday; r.total = S.total;
  r.fu = S.bigUp.n ? S.bigUp.ratio * 100 : null; r.fd = S.bigDown.n ? S.bigDown.ratio * 100 : null;
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function gpcSort(rows, key, dir) {
  if (key === "order") return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 센 종목 수, 밤사이 몫이 장중 몫보다 컸던(작았던) 종목, 두 몫의 부호가 달랐던 종목(밤사이엔 오르고 장중엔 내림 등)
// 비교는 화면에 보이는 한 자리 반올림 기준(차이 0.05%p 미만이면 "거의 같음")
function gpcCount(rows) {
  const L = rows.filter(x => x.S), sg = v => (v >= 0.05 ? 1 : v <= -0.05 ? -1 : 0);
  return { n: L.length, nightMore: L.filter(x => sg(x.night - x.inday) > 0).map(x => x.sym), indayMore: L.filter(x => sg(x.night - x.inday) < 0).map(x => x.sym),
    split: L.filter(x => sg(x.night) * sg(x.inday) < 0).map(x => x.sym) };
}
// 2026-12-30 17:51 개발 작업: 내보내기(cmpexport.js kind "gpc")에 넘길 값만 옮긴다 — 계산 없음. g = gpsStats 의 bigUp/bigDown 묶음
function gpcPack(x) {
  const G = g => (g ? { n: g.n, fill: g.fill, ratio: g.ratio, ci: g.ci ? [g.ci.lo, g.ci.hi] : null } : null), S = x.S;
  return { sym: x.sym, date: x.to || null, from: x.from || null, days: x.days, few: !S, night: x.night, inday: x.inday, total: x.total,
    bu: S ? G(S.bigUp) : null, bd: S ? G(S.bigDown) : null, upN: S ? S.up.n : null, downN: S ? S.down.n : null, flat: S ? S.flat : null, medAbs: S ? S.medAbs : null,
    regNone: S && typeof S.regNone === "number" ? S.regNone : null }; // 2026-12-31 16:51 개발 작업: 장세 고르기로 뺀(정할 수 없던) 갭 날 수 — 내보내기용, 계산 없음
}
// 장세 고르기: S = gpsStats 결과, R = gpsRegime 결과, reg = "all" | "hi" | "lo" → 큰 갭 두 묶음만 그 장세 것으로 바꾼 새 S(입력은 그대로). all · R 없음이면 S 그대로
const GPC_REGS = ["all", "hi", "lo"];
function gpcRegS(S, R, reg) {
  if (!S || !R || reg === "all" || !R[reg]) return S;
  return Object.assign({}, S, { bigUp: R[reg].bigUp, bigDown: R[reg].bigDown, regNone: R.none });
}
if (typeof module !== "undefined") module.exports = { GPC_KEYS, GPC_REGS, gpcRow, gpcSort, gpcCount, gpcPack, gpcRegS };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1, n: 252, reg: "all" }, KEY = "cmp-gap-n", RKEY = "cmp-gap-reg";
  try { const v = localStorage.getItem(KEY); if (v != null && GPS_SPANS.some(x => String(x[1]) === v)) S0.n = +v; } catch (e) { /* 기본 1년 */ }
  try { const v = localStorage.getItem(RKEY); if (GPC_REGS.indexOf(v) >= 0) S0.reg = v; } catch (e) { /* 기본 모든 날 */ }
  // 장세 기준 종목 일봉(SPY → 못 읽으면 QQQ) | null. SPY 를 다 읽으면 이 표를 다시 그림
  const mkNow = () => { let spy = null; try { if (typeof NXDS !== "undefined" && NXDS) { if (typeof nxdSpyLoad === "function") nxdSpyLoad(later); spy = Array.isArray(NXDS.spy) ? NXDS.spy : null; } } catch (e) { spy = null; }
    try { return typeof vsdMktPick === "function" && typeof gpsRegime === "function" ? vsdMktPick(books, spy) : null; } catch (e) { return null; } };
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const pct = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%", tone = v => (Math.abs(v) < 0.05 ? "" : v < 0 ? "down" : "up");
  const give = info => { try { if (typeof cmpExpGive === "function") cmpExpGive("gpc", info); } catch (e) { /* 내보내기만 못 함 */ } };
  const GPC_COLS = { night: "밤사이 몫", inday: "장중 몫", total: "전체 누적", fu: GPS_BIG + "%↑ 갭 그날 메움", fd: GPS_BIG + "%↓ 갭 그날 메움" };
  const gpcSortName = () => (S0.key === "order" || !GPC_COLS[S0.key] ? "내 순서" : GPC_COLS[S0.key] + (S0.dir < 0 ? " 높은 순" : " 낮은 순"));
  function setSpan(n) { if (!GPS_SPANS.some(x => x[1] === n)) return; S0.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpGapBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpGapBox"; b.setAttribute("aria-label", "밤사이 장중 견주기");
      const st = make("style"), T = "#cmpGapTable";
      st.textContent = "#cmpGapBox{display:flex;flex-direction:column;gap:10px}#cmpGapBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpGapSpan{align-self:flex-start}#cmpGapSpan button{min-height:36px}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.gpctot{font-weight:600}" + T + " td.gpcf{border-left:1px solid var(--line)}"
        + T + " td small{display:block;font-family:var(--body);font-size:10px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.gpcfew{color:var(--muted)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (min-width:380px) and (max-width:389.98px){" + T + " tbody th .go{padding-left:10px}" + T + " thead th:first-child button{padding-left:10px}" + "}";   // 2026-12-29 03:50: 380~389px 에서 CRWD 단추 글이 첫 칸(19%)보다 1px 넓던 것 — 그 폭에서만 왼쪽 여백 12 → 10px
      b.appendChild(st);
      b.appendChild(make("h2", "밤사이 · 장중 (지난 기록)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpGapSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
      GPS_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.gpcn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      const rs = make("div", null, "seg"); rs.id = "cmpGapReg"; rs.setAttribute("role", "group"); rs.setAttribute("aria-label", "큰 갭 메움을 셀 날(시장 장세)");
      GPC_REGS.forEach(k => { const x = make("button", k === "all" ? "모든 날" : k === "hi" ? "SPY 200일선 위" : "아래"); x.type = "button"; x.dataset.gpcr = k; rs.appendChild(x); });
      b.appendChild(make("p", "큰 갭 메움을 셀 날 (앞 거래일 시장 장세)", "foot")).id = "cmpGapRegT"; b.appendChild(rs);
      b.appendChild(cmpScopeSeg("cmpGapScope", "밤사이 · 장중"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpGapSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpGapTable"; t.setAttribute("aria-label", "종목별 밤사이 몫·장중 몫과 큰 갭 메움 비율"); put("div", "cmpGapWrap", "tbl").appendChild(t);
      put("p", "cmpGapFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-gpcn]"), s = e.target.closest("button[data-gpcs]"), o = e.target.closest("button[data-gpco]"), g = e.target.closest("button[data-gpcr]");
        if (g) { S0.reg = g.dataset.gpcr; try { localStorage.setItem(RKEY, S0.reg); } catch (e2) { /* 기억 못 해도 동작 */ } paint(); const f = b.querySelector('[data-gpcr="' + S0.reg + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (n) { setSpan(+n.dataset.gpcn); paint(); const f = b.querySelector('[data-gpcn="' + n.dataset.gpcn + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.gpcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-gpcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) openChart(o.dataset.gpco);
      });
    }
    const a = ["cmpWkdBox", "cmpStkBox", "cmpDcaBox", "cmpKrwBox", "cmpEmBox", "cmpUdBox", "cmpMonBox", "cmpDdBox", "cmpRelBox", "cmp24Box", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpGapSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.gpcn === S0.n)));
    const t = $id("cmpGapTable"), sum = $id("cmpGapSum"), wrap = $id("cmpGapWrap"), foot = $id("cmpGapFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; give({ rows: [] }); return; }
    const mk = S0.reg === "all" ? null : mkNow(), reg = mk ? S0.reg : "all", rn = mk ? mk.sym : "SPY";
    document.querySelectorAll("#cmpGapReg button").forEach(x => { x.setAttribute("aria-pressed", String(x.dataset.gpcr === S0.reg)); if (x.dataset.gpcr === "hi") x.textContent = rn + " 200일선 위"; });
    const regName = reg === "all" ? "" : "앞 거래일 " + rn + " 200일선 " + (reg === "hi" ? "위" : "아래") + "인 갭 날만";
    const rows = syms.map(s => { const all = gpsDays(books[s].rows), D = S0.n ? all.slice(-S0.n) : all, S = D.length < GPS_MIN ? null : gpsStats(D);
      const r = gpcRow(s, S && reg !== "all" ? gpcRegS(S, gpsRegime(D, mk.rows, 200), reg) : S, D.length); r.from = D.length ? D[0].d : null; r.to = D.length ? D[D.length - 1].d : null; return r; });
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["night", "밤사이", "몫"], ["inday", "장중", "몫"], ["total", "전체", "누적"], ["fu", GPS_BIG + "%↑ 갭", "그날 메움"], ["fd", GPS_BIG + "%↓ 갭", "그날 메움"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.gpcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    const sorted = gpcSort(rows, S0.key, S0.dir);
    sorted.forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.gpco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.S) { const td = make("td", "표본 부족: 센 거래일 " + x.days + "일(" + GPS_MIN + "일 이상이어야 셈)", "soft"); td.colSpan = 5; tr.appendChild(td); return; }
      const cell = (text, small, cls) => { const td = make("td", text, "num " + (cls || "")); if (small != null) td.appendChild(make("small", small)); tr.appendChild(td); return td; };
      cell(pct(x.night), null, tone(x.night)); cell(pct(x.inday), null, tone(x.inday)); cell(pct(x.total), x.days + "일", "gpctot " + tone(x.total));
      [x.S.bigUp, x.S.bigDown].forEach((g, k) => {
        const td = cell(g.n ? (g.ratio * 100).toFixed(0) + "%" : "—", g.n ? g.fill + "/" + g.n + "일" + (g.ci ? "" : " 표본 부족") : "없음", "gpcf" + (g.n && !g.ci ? " gpcfew" : ""));
        td.title = (k ? "갭 하락" : "갭 상승") + " " + g.n + "일 중 " + g.fill + "일 메움" + (g.ci ? ", 95% 구간 " + (g.ci.lo * 100).toFixed(0) + "~" + (g.ci.hi * 100).toFixed(0) + "%" : "");
      });
    });
    const C = gpcCount(rows), noneN = rows.reduce((a, x) => a + (x.S && x.S.regNone ? x.S.regNone : 0), 0), last = rows.filter(x => x.S).map(x => x.to).sort().pop();
    if (!C.n) sum.textContent = "이 기간으로 셀 수 있는 종목이 없습니다(" + GPS_MIN + "거래일 미만).";
    else {
      const part = (l, w) => (l.length ? w + " " + l.length + "개(" + l.join(", ") + ")" : "");
      sum.textContent = (last ? ymd(last) + " 종가까지 " : "") + C.n + "개 종목 중 누적 등락의 밤사이 몫이 장중 몫보다 컸던 종목 " + C.nightMore.length + "개, 장중 몫이 더 컸던 종목 " + C.indayMore.length + "개"
        + (C.n - C.nightMore.length - C.indayMore.length ? ", 거의 같았던 종목 " + (C.n - C.nightMore.length - C.indayMore.length) + "개" : "") + ". "
        + (C.split.length ? part(C.split, "밤사이와 장중의 방향이 반대였던 종목") + "." : "모든 종목에서 밤사이와 장중의 방향이 같았습니다.")
        + (regName ? " 두 \"그날 메움\" 칸은 " + regName + " 셌습니다(밤사이 · 장중 · 전체 몫은 모든 날)." : "");
    }
    const odd = rows.filter(x => x.S && last && x.to !== last), cut = rows.filter(x => x.S && S0.n && x.days < S0.n);
    const regFoot = S0.reg === "all" ? "" : !mk ? "장세 기준(SPY · QQQ) 저장 일봉을 아직 못 읽어 큰 갭 메움을 모든 날로 셌습니다" + (typeof NXDS !== "undefined" && NXDS && NXDS.st === "loading" ? "(SPY 일봉 읽는 중 — 다 읽으면 다시 그림). " : ". ")
      : "장세 = 갭이 난 날의 앞 거래일 " + (mk.sym === "SPY" ? "SPY(S&P 500 추종 ETF, 저장 일봉 data/SPY.csv)" : "QQQ(나스닥 100 추종 ETF — SPY 저장 일봉을 못 읽어 대신 씀)") + " 종가가 그날까지 200거래일 평균보다 위인지 · 아래인지(갭이 나기 전에 알 수 있는 값만, 차트 탭 \"시장 장세별로 나눠 보면\"과 같은 셈). "
        + (noneN ? "200거래일이 안 돼 장세를 정할 수 없던 갭 날(모든 종목 합쳐 " + noneN + "일)은 두 칸에서 뺐습니다. " : "") + "장세로 나누면 칸마다 날 수가 줄어 표본 부족이 늘 수 있습니다. ";
    foot.textContent = regFoot + (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
      + (cut.length ? "시세가 짧아 " + cut.map(x => x.sym + " " + x.days + "일").join(", ") + "만 셌습니다. " : "")
      + "밤사이 몫 = 날마다 전일 정규장 종가 → 그날 시가만 이어 붙인 누적, 장중 몫 = 시가 → 종가만 이어 붙인 누적, (1+밤사이)×(1+장중) = 1+전체. "
      + GPS_BIG + "%↑·↓ 갭 = 시가가 전일 종가보다 " + GPS_BIG + "% 이상 높게·낮게 시작한 날, 그날 메움 = 그날 일봉 저가(갭 상승)·고가(갭 하락)가 전일 종가에 닿은 비율, 작은 글씨 = 메운 날/그런 날. "
      + GPS_NMIN + "일 미만이면 표본 부족(칸을 길게 누르거나 마우스를 올리면 95% 윌슨 구간). 큰 갭 기준 " + GPS_BIG + "% 는 표시용 관습값입니다. "
      + "가격: 저장된 확정 일봉(분할 조정, 배당 미반영 — 배당락일의 밤사이 몫은 배당만큼 낮게 나옴)이라 받아 둔 지금 가격·시간외 가격은 넣지 않았습니다. 일봉 고가·저가에 정규장 밖 체결이 들어가는지는 확인하지 않았습니다. "
      + "여러 종목을 합친 셈은 종목끼리 같이 움직여 서로 독립이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 나눠 센 것일 뿐 다음 날 갭·메움의 확률이 아니며 매수·매도 추천이 아닙니다.";
    const sp = GPS_SPANS.find(v => v[1] === S0.n);
    give({ scope: cmpScopeName(), sort: gpcSortName(), rows: sorted.map(gpcPack), gpc: { span: S0.n, spanName: (sp ? sp[0] : String(S0.n)) + (regName ? " · 큰 갭 메움은 " + regName : ""), reg, mkSym: reg !== "all" ? mk.sym : null, regNone: reg !== "all" ? noneN : null, big: GPS_BIG, nmin: GPS_NMIN, min: GPS_MIN, last: last || null, sum: sum.textContent } });
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartGapGo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0); else if (go) { setSpan(+go.dataset.n); showTab("compare"); cddGoTo("cmpGapBox"); } }, true);   // 누른 버튼이 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
  // 2026-12-28 08:50: cmpgo.js 가 종목 이름을 눌러 차트 칸으로 보내기 직전에 부름 — 이 표의 기간을 짝 칸에도 맞춘다(없으면 맞춤만 빠짐)
  window.gpcGoPre = () => { if (typeof window.gapSetSpan === "function") window.gapSetSpan(S0.n); };
})();
