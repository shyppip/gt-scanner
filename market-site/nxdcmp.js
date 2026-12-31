// nxdcmp.js — 비교 탭 "다음 날 이어짐 · 되돌림" 표 (2026-12-29 19:31 개발 작업, 19:13 회차가 남긴 후보 "비교 탭 짝 표").
// 관심종목마다 차트 탭 "오른 날 · 내린 날 다음 날" 칸(nextday.js)과 같은 셈을 한 표로 견준다:
//   1거래일 자기상관(이분산 강건 ±1.96 × 표준오차 안이면 "구분 안 됨") · 오른 날 다음 날 오른 비율 · 내린 날 다음 날 오른 비율 · 모든 날(기준선) · 5거래일 분산비와 검정값.
// 계산은 nxdCut · nxdCond · nxdAcf · nxdVr · nxdWord(nextday.js)와 mvReturns(movesize.js) — 두 화면 값이 늘 같다. 가격은 저장된 확정 일봉. 커넥터 · db 는 부르지 않는다.
// 지난 기록을 센 것일 뿐 — 다음 날 방향 · 확률 · 예측 · 점수 · 순위 · 매수 · 매도 판단을 만들지 않는다. 글자는 textContent 로만 넣는다.
// 2026-12-29 20:50: 차트 탭 "시장 국면별로 나눠 보기" 안 단추 .nxdrgo(data-n · data-g = hi|lo)도 듣고 기간과 함께 국면(setReg)까지 맞춘다. #chartNxdGo 는 국면을 바꾸지 않는다(예전 그대로).
// 2026-12-29 19:50: 차트 탭 칸의 단추 #chartNxdGo(data-n = 기간)를 듣고 이 표를 같은 기간으로 열어 그 자리로 옮긴다(정렬 · 범위는 이 표에 있던 값 그대로).
// 2026-12-29 20:31: "시장 국면" 고르기(모든 날 · SPY 200일선 위 · 아래 — SPY 가 없으면 QQQ, 차트 탭 칸과 같은 nxdMkt · nxdCondReg). 국면을 고르면 오른 날 · 내린 날 · 모든 날 ↑ 세 칸만 그 국면(조건이 된 전날의 국면) 값으로 바뀌고,
//   자기상관 · 분산비는 이어진 날이 있어야 하는 셈이라 나누지 않고 기간 전체 값 그대로(머리글에 "전체"로 밝힘).
// 2026-12-29 21:31: "흔들림 국면" 고르기(흔들림 큼 · 작음 — 조건이 된 전날 SPY(없으면 QQQ) 최근 20거래일 변동성이 그날까지 1년 중앙값보다 큰지, 차트 탭 칸과 같은 nxdVolMkt · nxdCondReg).
//   200일선 국면과 같은 자리(오른 날 · 내린 날 · 그 국면 ↑ 세 칸)만 바뀌고, 한 번에 국면 하나만 고른다(두 국면을 겹쳐 나누지 않음 — 표본이 너무 줄어듦). 차트 탭 흔들림 칸 단추 .nxdrgo(data-g = vhi|vlo)도 같은 길로 온다.
// 2026-12-31 13:31: 국면 기준 종목을 nextday.js nxdMktPick 으로 고름 — SPY 가 books 에 없으면 nextday.js 가 읽어 둔 data/SPY.csv(NXDS.spy), 다 읽으면 이 표를 다시 그림(later). 없으면 예전처럼 QQQ.
// 2026-12-29 22:50: 표를 그릴 때마다 cmpexport.js 내보내기("nxd")로 정렬한 줄 · 기간 · 국면을 넘긴다(give). 새 계산 없음.
// movesize.js · nextday.js · compare.js(cmpScope* · cddGoTo · cmpColor) · bigcmp.js 다음에 불러온다. nxcRow · nxcSort · nxcCount 는 node 로 테스트할 수 있다.
const NXC_KEYS = ["order", "rho", "up", "down", "all", "vr"];
const NXC_REGS = [["모든 날", "all"], ["200일선 위", "hi"], ["200일선 아래", "lo"], ["흔들림 큼", "vhi"], ["흔들림 작음", "vlo"]];   // 시장 국면 고르기(2026-12-29 20:31) · 흔들림 국면(21:31, mkt 자리에 nxdVolMkt 를 넘김)
const NXC_VREG = g => g === "vhi" ? "hi" : g === "vlo" ? "lo" : g;   // 흔들림 국면 → nxdCondReg 의 hi · lo
// rets = 이미 기간으로 자른 [{d, r(%)}], min = 셀 수 있는 최소 거래일 수 → 한 줄. 모자라면 ok:false
// mkt = nxdMkt(SPY 또는 QQQ 일봉), reg = "hi" | "lo" 이면 오른 날 · 내린 날 · 모든 날 ↑ 를 그 국면 값(nxdCondReg)으로. 자기상관 · 분산비는 늘 기간 전체
function nxcRow(sym, rets, min, mkt, reg) {
  const R = Array.isArray(rets) ? rets : [], r = { sym, days: R.length, ok: false, rho: null, se: null, word: null, up: null, down: null, all: null, vr: null, vz: null, C: null,
    from: R.length ? R[0].d : null, to: R.length ? R[R.length - 1].d : null };
  if (R.length < min) return r;
  const C = nxdCond(R), A = nxdAcf(R, NXD_LAGS), V = nxdVr(R, NXD_Q, A), a1 = A && A.list[0];
  r.ok = true; r.C = C;
  if (a1) { r.rho = a1.rho; r.se = a1.se; r.word = nxdWord(a1); }
  const rk = NXC_VREG(reg);   // vhi · vlo 이면 mkt 는 nxdVolMkt(흔들림 큼 = true) — 셈은 200일선과 같은 nxdCondReg
  if ((rk === "hi" || rk === "lo") && mkt && typeof nxdCondReg === "function") { const G = nxdCondReg(R, mkt); r.C = G[rk]; r.reg = reg; r.na = G.na; }
  r.up = r.C.up.ratio; r.down = r.C.down.ratio; r.all = r.C.all.ratio;
  if (V) { r.vr = V.vr; r.vz = V.z; }
  return r;
}
// 값으로 줄을 세운다. 값이 없는 줄은 늘 맨 아래, 입력은 바꾸지 않는다. 같은 값이면 내 순서
function nxcSort(rows, key, dir) {
  if (key === "order" || NXC_KEYS.indexOf(key) < 0) return rows.slice();
  return rows.map((x, i) => ({ x, i, v: x[key] })).sort((a, b) => (a.v == null) - (b.v == null) || (a.v == null ? 0 : (a.v - b.v) * dir) || a.i - b.i).map(o => o.x);
}
// 1거래일 자기상관 판정별 종목(이어지는 쪽 · 되돌아가는 쪽 · 구분 안 됨)과 분산비가 1 과 구분된 종목
function nxcCount(rows) {
  const L = rows.filter(x => x.ok && x.word), by = w => L.filter(x => x.word === w).map(x => x.sym);
  return { n: L.length, cont: by("이어지는 쪽"), rev: by("되돌아가는 쪽"), none: by("0 과 구분 안 됨"),
    vrOut: rows.filter(x => x.ok && x.vz != null && Math.abs(x.vz) >= NXD_Z).map(x => x.sym + (x.vr > 1 ? "(1 보다 큼)" : "(1 보다 작음)")) };
}
if (typeof module !== "undefined") module.exports = { NXC_KEYS, NXC_REGS, NXC_VREG, nxcRow, nxcSort, nxcCount };

if (typeof document !== "undefined" && typeof onShow !== "undefined") (function () {
  const S0 = { key: "order", dir: -1, n: 252, reg: "all" }, KEY = "cmp-nxd-n", RKEY = "cmp-nxd-reg", MIN = 60;
  try { const v = localStorage.getItem(KEY); if (v != null && NXD_SPANS.some(x => String(x[1]) === v)) S0.n = +v; } catch (e) { /* 기본 1년 */ }
  try { const v = localStorage.getItem(RKEY); if (NXC_REGS.some(x => x[1] === v)) S0.reg = v; } catch (e) { /* 기본 모든 날 */ }
  const make = (tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
  const $id = id => document.getElementById(id), ymd = d => d.slice(2).replace(/-/g, "/");
  const sg2 = v => (v < 0 ? "\u2212" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2);
  const SHORT = { "이어지는 쪽": "이어짐", "되돌아가는 쪽": "되돌림", "0 과 구분 안 됨": "구분 안 됨" };
  function setSpan(n) { if (!NXD_SPANS.some(x => x[1] === n)) return; S0.n = n; try { localStorage.setItem(KEY, String(n)); } catch (e) { /* 기억 못 해도 동작 */ } }
  function setReg(g) { if (!NXC_REGS.some(x => x[1] === g)) return; S0.reg = g; try { localStorage.setItem(RKEY, g); } catch (e) { /* 기억 못 해도 동작 */ } }
  function box() {
    let b = $id("cmpNxdBox");
    if (!b) {
      if (!$id("cmpFoot")) return null;
      b = make("section"); b.id = "cmpNxdBox"; b.setAttribute("aria-label", "다음 날 이어짐 되돌림 견주기");
      const st = make("style"), T = "#cmpNxdTable";
      st.textContent = "#cmpNxdBox{display:flex;flex-direction:column;gap:10px}#cmpNxdBox .dsh{margin:8px 0 -2px;font-size:15px}#cmpNxdSpan,#cmpNxdReg,#cmpNxdVol{align-self:flex-start}#cmpNxdVol{margin-top:-4px}#cmpNxdSpan button,#cmpNxdReg button,#cmpNxdVol button{min-height:36px}#cmpNxdReg button,#cmpNxdVol button{white-space:nowrap}@media (max-width:359.98px){#cmpNxdReg button,#cmpNxdVol button{padding-left:10px;padding-right:10px;font-size:12.5px}}#cmpNxdRegL{margin:0 0 -6px;font-size:12px;color:var(--muted)}"
        + T + " th," + T + " td{white-space:nowrap}" + T + " thead th{padding:0;vertical-align:bottom}" + T + " thead th:first-child{width:19%}"
        + T + " thead th button{width:100%;min-height:44px;padding:9px 6px 9px 0;font-size:11.5px;line-height:1.3;text-align:right;color:var(--soft);white-space:normal;word-break:keep-all}" + T + " thead th:first-child button{text-align:left;padding-left:12px}"
        + T + " thead th button span," + T + " thead th button small{display:block}" + T + " thead th button small{font-size:10.5px;font-weight:400;color:var(--muted)}" + T + " thead th[aria-sort] button span{color:var(--ink);font-weight:600}"
        + T + " tbody th{vertical-align:top}" + T + " tbody th .go{padding:9px 2px 9px 12px}" + T + " td{padding:9px 6px 9px 0;font-size:12.5px;vertical-align:top}" + T + " td.nxcr{font-weight:600}" + T + " td.nxcb{border-left:1px solid var(--line)}"
        + T + " td small{display:block;font-family:var(--body);font-size:10px;font-weight:400;color:var(--muted);line-height:1.35}" + T + " td.nxcfew{color:var(--muted)}" + T + " td.soft{color:var(--muted);font-family:var(--body);font-size:12px;white-space:normal}"
        + "@media (max-width:379px){" + T + " tbody th .go{padding-left:8px;gap:4px;font-size:12px}" + T + " thead th:first-child button{padding-left:8px}" + T + " td{padding-right:4px;font-size:11.5px}" + T + " td small{font-size:9.5px}" + T + " thead th button{padding-right:4px}}"
        + "@media (max-width:349.98px){" + T + " tbody th .go{padding-left:6px;padding-right:0;gap:3px;font-size:11.5px}" + T + " thead th:first-child button{padding-left:6px}" + T + " td{padding-right:3px;font-size:11px}}"
        + "@media (min-width:380px) and (max-width:399.98px){" + T + " tbody th .go{padding-left:8px}" + T + " thead th:first-child button{padding-left:10px}}";
      b.appendChild(st);
      b.appendChild(make("h2", "다음 날 이어짐 · 되돌림 (지난 기록)", "dsh"));
      const seg = make("div", null, "seg"); seg.id = "cmpNxdSpan"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "센 기간");
      NXD_SPANS.forEach(([t, n]) => { const x = make("button", t); x.type = "button"; x.dataset.nxcn = String(n); seg.appendChild(x); }); b.appendChild(seg);
      const rl = make("p", "시장 국면 (조건이 된 전날)"); rl.id = "cmpNxdRegL"; b.appendChild(rl);
      const rg = make("div", null, "seg"); rg.id = "cmpNxdReg"; rg.setAttribute("role", "group"); rg.setAttribute("aria-labelledby", "cmpNxdRegL");
      const vg = make("div", null, "seg"); vg.id = "cmpNxdVol"; vg.setAttribute("role", "group"); vg.setAttribute("aria-label", "흔들림 국면");   // 2026-12-29 21:31: 흔들림 국면은 둘째 줄(한 줄에 다섯은 휴대폰 폭을 넘음)
      NXC_REGS.forEach(([t, g]) => { const x = make("button", t); x.type = "button"; x.dataset.nxcg = g; (g === "vhi" || g === "vlo" ? vg : rg).appendChild(x); }); b.appendChild(rg); b.appendChild(vg);
      b.appendChild(cmpScopeSeg("cmpNxdScope", "다음 날 이어짐 · 되돌림"));
      const put = (tag, id, cls) => { const x = make(tag, null, cls); x.id = id; b.appendChild(x); return x; };
      put("p", "cmpNxdSum", "foot").setAttribute("role", "status");
      const t = make("table"); t.id = "cmpNxdTable"; t.setAttribute("aria-label", "종목별 1거래일 자기상관, 오른 날 내린 날 다음 날 오른 비율, 5거래일 분산비"); put("div", "cmpNxdWrap", "tbl").appendChild(t);
      put("p", "cmpNxdFoot", "foot");
      b.addEventListener("click", e => {
        const n = e.target.closest("button[data-nxcn]"), s = e.target.closest("button[data-nxcs]"), o = e.target.closest("button[data-nxco]"), g = e.target.closest("button[data-nxcg]");
        if (g) { setReg(g.dataset.nxcg); paint(); const f = b.querySelector('[data-nxcg="' + g.dataset.nxcg + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (n) { setSpan(+n.dataset.nxcn); paint(); const f = b.querySelector('[data-nxcn="' + n.dataset.nxcn + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (s) { const k = s.dataset.nxcs; if (k !== "order" && S0.key === k) S0.dir *= -1; else { S0.key = k; S0.dir = -1; } paint(); const f = b.querySelector('[data-nxcs="' + k + '"]'); if (f) f.focus({ preventScroll: true }); }
        else if (o) { if (typeof openChart === "function") openChart(o.dataset.nxco); }
      });
    }
    const a = ["cmpBmvBox", "cmpCdlBox", "cmpAdxBox", "cmpTgdBox", "cmpAvxBox", "cmpTrlBox", "cmpFoot"].map($id).find(Boolean);   // 비교 탭 맨 아래(가장 최근 표 다음)
    if (a && b.previousElementSibling !== a) a.after(b);
    return b;
  }
  function paint() {
    if (typeof cmp === "undefined" || !cmp.ready || typeof mvReturns !== "function" || typeof nxdCond !== "function" || !box()) return;
    try { cmpScopePaint(); } catch (e) { /* 범위 버튼 글자만 못 맞춤 */ }
    document.querySelectorAll("#cmpNxdSpan button").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.nxcn === S0.n)));
    const t = $id("cmpNxdTable"), sum = $id("cmpNxdSum"), wrap = $id("cmpNxdWrap"), foot = $id("cmpNxdFoot"); t.textContent = ""; foot.textContent = ""; wrap.hidden = true;
    const syms = cmpScopeNow(); if (!syms.length) { give(null); sum.textContent = cmpScope === "picked" ? CMP_SCOPE_EMPTY : "계산할 수 있는 종목이 없습니다."; return; }
    const pk = typeof nxdMktPick === "function", spy = pk && typeof NXDS !== "undefined" ? NXDS.spy : null; if (pk && typeof nxdSpyLoad === "function") nxdSpyLoad(later);   // 2026-12-31 13:31: SPY 는 data/SPY.csv(nextday.js 가 한 번 읽음)
    const MP = pk && typeof nxdMkt === "function" ? nxdMktPick(books, nxdMkt, spy) : null, mSym = MP ? MP.sym : null, mkt = MP ? MP.map : null;   // 차트 탭 칸과 같음(고정 규칙 7-8: SPY, 없으면 QQQ)
    const VP = pk && typeof nxdVolMkt === "function" ? nxdMktPick(books, nxdVolMkt, spy) : null, vSym = VP ? VP.sym : null, vmk = VP ? VP.map : null;   // 차트 탭 흔들림 칸과 같음(2026-12-29 21:31)
    const isV = S0.reg === "vhi" || S0.reg === "vlo", reg = isV ? (vmk ? S0.reg : "all") : (mkt ? S0.reg : "all"), rSym = isV ? vSym : mSym;
    const RT = { all: "모든 날", hi: "200일선 위", lo: "200일선 아래", vhi: "흔들림 큼", vlo: "흔들림 작음" };
    document.querySelectorAll("#cmpNxdReg button, #cmpNxdVol button").forEach(x => { const g = x.dataset.nxcg, v = g === "vhi" || g === "vlo"; x.textContent = RT[g] || g;
      x.setAttribute("aria-label", g === "all" ? "시장 국면 나누지 않음" : "전날 " + ((v ? vSym : mSym) || "SPY") + " " + (v ? "최근 20일 변동성 " + (g === "vhi" ? "큼" : "작음") : x.textContent)); x.disabled = g !== "all" && !(v ? vmk : mkt); x.setAttribute("aria-pressed", String(g === reg)); });
    const rgl = $id("cmpNxdRegL"); if (rgl) rgl.textContent = (mkt ? "시장 국면 (조건이 된 전날 " + mSym + " 종가가 200거래일 평균 위 · 아래" : "시장 국면: SPY · QQQ 시세가 200거래일보다 짧아 200일선으로 나눌 수 없음 (")
      + (vmk ? " · 아랫줄: 전날 " + vSym + " 최근 " + NXD_VD + "거래일 변동성이 1년 중앙값보다 큼 · 작음)" : " · 흔들림 국면은 SPY · QQQ 시세가 " + (typeof NXD_VD !== "undefined" ? NXD_VD + NXD_VY : 272) + "거래일보다 짧아 못 나눔)");
    const rows = syms.map(s => nxcRow(s, nxdCut(mvReturns(books[s].rows), S0.n).rets, MIN, isV ? vmk : mkt, reg));
    wrap.hidden = false;
    const hr = make("tr");
    [["order", "종목", ""], ["rho", "자기상관", reg === "all" ? "1거래일" : "1거래일 · 전체"], ["up", "오른 날", "다음 날 ↑"], ["down", "내린 날", "다음 날 ↑"], ["all", reg === "all" ? "모든 날" : "그 국면", "기준선 ↑"], ["vr", "분산비", reg === "all" ? "5거래일" : "5거래일 · 전체"]].forEach(h => {
      const th = make("th"), bt = make("button"), on = S0.key === h[0] && h[0] !== "order"; th.scope = "col"; bt.type = "button"; bt.dataset.nxcs = h[0];
      bt.appendChild(make("span", h[1] + (on ? (S0.dir > 0 ? " ▲" : " ▼") : ""))); if (h[2]) bt.appendChild(make("small", h[2]));
      bt.setAttribute("aria-label", h[0] === "order" ? "내 순서로 되돌리기" : h[1] + " " + h[2] + " 순으로 정렬"); if (on) th.setAttribute("aria-sort", S0.dir > 0 ? "ascending" : "descending");
      th.appendChild(bt); hr.appendChild(th); });
    t.appendChild(make("thead")).appendChild(hr); const tb = t.appendChild(make("tbody"));
    nxcSort(rows, S0.key, S0.dir).forEach(x => {
      const tr = make("tr"), th = make("th"), go = make("button", null, "go"); th.scope = "row"; go.type = "button"; go.dataset.nxco = x.sym;
      const dot = make("i"); dot.style.background = cmpColor(x.sym); go.appendChild(dot); go.appendChild(document.createTextNode(x.sym)); th.appendChild(go); tr.appendChild(th); tb.appendChild(tr);
      if (!x.ok) { const td = make("td", "표본 부족: 센 거래일 " + x.days + "일(" + MIN + "일 이상이어야 셈)", "soft"); td.colSpan = 5; tr.appendChild(td); return; }
      const cell = (text, small, cls) => { const td = make("td", text, "num " + (cls || "")); if (small != null) td.appendChild(make("small", small)); tr.appendChild(td); return td; };
      const out = x.word === "이어지는 쪽" ? "up" : x.word === "되돌아가는 쪽" ? "down" : "";
      const c1 = cell(x.rho == null ? "—" : sg2(x.rho), x.word ? SHORT[x.word] || x.word : "셀 수 없음", "nxcr " + out);
      if (x.se != null) c1.title = "0 과 구분되는 크기 ±" + (NXD_Z * x.se).toFixed(2) + " (" + x.days + "거래일)";
      [x.C.up, x.C.down].forEach((o, k) => {
        const inb = o.ci && x.all != null ? (o.ci.lo <= x.all && x.all <= o.ci.hi) : null;
        const td = cell(o.ratio == null ? "—" : o.ratio.toFixed(0) + "%", o.n ? (o.ci ? (inb ? o.n + "번" : "기준선 밖") : o.n + "번 부족") : "없음", "nxcb" + (o.n && !o.ci ? " nxcfew" : ""));
        td.title = (k ? "내린 날" : "오른 날") + " 다음 날 " + o.n + "번 중 " + o.up + "번 오름" + (o.ci ? ", 95% 윌슨 구간 " + o.ci.lo.toFixed(0) + "~" + o.ci.hi.toFixed(0) + "%" : "");
      });
      cell(x.all == null ? "—" : x.all.toFixed(0) + "%", x.C.all.n + "번", "nxcb");
      const vo = x.vz != null && Math.abs(x.vz) >= NXD_Z;
      cell(x.vr == null ? "—" : x.vr.toFixed(2), x.vz == null ? "" : "검정 " + sg2(x.vz), vo ? "nxcr" : "");
    });
    const C = nxcCount(rows), last = rows.filter(x => x.ok).map(x => x.to).sort().pop(), part = (l, w) => w + " " + l.length + "개" + (l.length ? "(" + l.join(", ") + ")" : "");
    const regTxt = reg === "all" ? "" : " 다음 날 ↑ 세 칸은 전날 " + rSym + (isV ? " 최근 20일 변동성이 1년 중앙값보다 " + (reg === "vhi" ? "컸던" : "작았던") + " 날만" : " 가 200일선 " + (reg === "hi" ? "위" : "아래") + "였던 날만") + " 셌습니다(자기상관 · 분산비는 기간 전체 값).";
    give(nxcSort(rows, S0.key, S0.dir), C, last, reg, rSym, RT);
    if (!C.n) sum.textContent = "이 기간으로 셀 수 있는 종목이 없습니다(" + MIN + "거래일 미만).";
    else sum.textContent = (last ? ymd(last) + " 종가까지 " : "") + C.n + "개 종목의 1거래일 자기상관: " + part(C.cont, "이어지는 쪽") + ", " + part(C.rev, "되돌아가는 쪽") + ", " + part(C.none, "0 과 구분 안 됨") + ". "
      + (C.vrOut.length ? "5거래일 분산비가 1 과 구분된 종목: " + C.vrOut.join(", ") + "." : "5거래일 분산비는 모든 종목에서 1 과 구분되지 않았습니다.") + regTxt;
    const odd = rows.filter(x => x.ok && last && x.to !== last), cut = rows.filter(x => x.ok && S0.n && x.days < S0.n);
    const naL = reg === "all" ? [] : rows.filter(x => x.ok && x.na), regFoot = reg === "all" ? "" : isV ? "흔들림 국면 = 조건이 된 날(전날)까지 " + rSym + " 최근 " + NXD_VD + "거래일 하루 등락의 표준편차가 그날까지 " + NXD_VY + "거래일(약 1년) 동안 같은 값들의 중앙값보다 크면 \"흔들림 큼\", 아니면 \"흔들림 작음\" — 그날까지의 값만 씁니다(앞을 보지 않음). "
      + "\"그 국면 기준선\" · \"기준선 밖\"은 그 국면 안에서 견준 것입니다. 국면을 나누면 표본이 줄어 범위가 넓어지고, 국면 차이가 우연일 수도 있습니다. 200일선 국면과 겹치는 날이 많아 서로 독립된 근거가 아니며, 두 국면을 겹쳐 나누지는 않습니다. 20일 · 1년 · 중앙값은 관습값으로 고정. "
      + (naL.length ? rSym + " 시세가 " + (NXD_VD + NXD_VY) + "거래일 쌓이기 전 · 날짜가 없어 빠진 짝: " + naL.map(x => x.sym + " " + x.na + "번").join(", ") + ". " : "")
      : "시장 국면 = 조건이 된 날(전날) " + mSym + "(" + (mSym === "SPY" ? "S&P 500 추종 ETF" : "나스닥 100 추종 ETF — SPY 시세가 없어 대신 씀") + ") 종가가 그날까지 200거래일 평균보다 위인지 아래인지 — 그날까지의 값만 씁니다(앞을 보지 않음). "
      + "\"그 국면 기준선\" = 그 국면에 든 모든 날의 다음 날 오른 비율이고, \"기준선 밖\"도 그 국면 기준선과 견준 것입니다. 국면을 나누면 표본이 줄어 범위가 넓어지고, 국면 차이가 우연일 수도 있습니다. 자기상관 · 분산비는 이어진 거래일이 필요해 국면으로 나누지 않았습니다. 200일은 관습값으로 고정. "
      + (naL.length ? mSym + " 200일이 쌓이기 전 · 날짜가 없어 빠진 짝: " + naL.map(x => x.sym + " " + x.na + "번").join(", ") + ". " : "");
    foot.textContent = regFoot + (odd.length ? "마지막 거래일이 다른 종목: " + odd.map(x => x.sym + " " + ymd(x.to)).join(", ") + ". " : "")
      + (cut.length ? "시세가 짧아 " + cut.map(x => x.sym + " " + x.days + "일").join(", ") + "만 셌습니다. " : "")
      + "하루 등락 = 전일 종가 → 그날 종가. 자기상관 = 하루 등락(기간 평균을 뺀 값)과 바로 전 거래일 등락이 같은 쪽이었던 정도(+ 이어짐 · − 되돌림), ±1.96 × 이분산 강건 표준오차 안이면 \"구분 안 됨\"(칸을 길게 누르거나 마우스를 올리면 그 크기). "
      + "오른 날 · 내린 날 다음 날 ↑ = 그 다음 날 오른 비율, 작은 글씨 = 센 번수(\"기준선 밖\" = 95% 윌슨 구간에 모든 날 비율이 들지 않음, \"부족\" = " + NXD_WMIN + "번 미만이라 구간을 내지 않음 — 칸을 길게 누르면 번수와 구간). "
      + "분산비 = 겹치는 5거래일 등락의 분산 ÷ (5 × 하루 등락의 분산), 1 보다 크면 5일 단위로 더 크게 움직임(이어짐), 작으면 덜(되돌림), 검정값 절댓값 1.96 미만이면 1 과 구분 안 됨. "
      + "셈은 차트 탭 \"오른 날 · 내린 날 다음 날\" 칸과 같습니다(종목 이름을 누르면 그 종목 차트). 기간 · 1.96 은 관습값으로 고정. 가격: 저장된 확정 일봉(분할 조정, 배당 미반영)이라 받아 둔 지금 가격 · 시간외 가격은 넣지 않았습니다. "
      + "종목이 많으면 아무 경향이 없어도 몇 개는 우연히 범위를 넘을 수 있고(20개 중 1개꼴), 종목끼리 같이 움직여 서로 독립이 아닙니다. 머리글을 누르면 그 값 순으로 줄을 세웁니다(좋고 나쁨의 순위가 아님). 지난 기록을 센 것일 뿐 다음 날의 방향 · 확률이 아니며 매수 · 매도 추천이 아닙니다.";
  }
  // 2026-12-29 22:50 회차: cmpexport.js "다음 날 표 내보내기"(cmpExpGive("nxd", …))에 넘긴다 — 화면 기간 · 국면 · 정렬 · 범위 그대로, 새 계산 없음(값만 옮겨 담음).
  // 이름이 겹치지 않게(base · kind 는 내보내기 쪽이 다른 뜻으로 씀) 칸마다 {n, up, ratio, lo, hi} 만 옮긴다. 내보내기 칸이 실패해도 표는 그대로
  function give(rows, C, last, reg, rSym, RT) {
    try {
      if (typeof cmpExpGive !== "function") return;
      if (!rows) { cmpExpGive("nxd", { rows: [] }); return; }
      const HD = { rho: "자기상관", up: "오른 날 다음 날 ↑", down: "내린 날 다음 날 ↑", all: reg === "all" ? "모든 날 기준선" : "그 국면 기준선", vr: "분산비" }, hd = HD[S0.key];
      const cp = o => (o ? { n: o.n, up: o.up, ratio: o.ratio, lo: o.ci ? o.ci.lo : null, hi: o.ci ? o.ci.hi : null } : null);
      cmpExpGive("nxd", { scope: cmpScopeName(), sort: S0.key === "order" || !hd ? "내 순서" : hd + (S0.dir < 0 ? " 높은 순" : " 낮은 순"),
        rows: rows.map(x => ({ sym: x.sym, ok: x.ok, days: x.days, from: x.from, to: x.to, rho: x.rho, se: x.se, word: x.word, vr: x.vr, vz: x.vz, na: x.na || 0,
          up: x.ok ? cp(x.C.up) : null, down: x.ok ? cp(x.C.down) : null, all: x.ok ? cp(x.C.all) : null })),
        nxd: { span: S0.n, spanName: (NXD_SPANS.find(s => s[1] === S0.n) || ["전체"])[0] === "전체" ? "저장 전체" : "최근 " + (NXD_SPANS.find(s => s[1] === S0.n) || [""])[0], reg, regName: RT[reg] || reg, rSym: rSym || null,
          min: MIN, z: NXD_Z, wmin: NXD_WMIN, last: last || null, cn: C.n, cont: C.cont.slice(), rev: C.rev.slice(), none: C.none.slice(), vrOut: C.vrOut.slice() } });
    } catch (e) { /* 내보내기 칸만 못 채움 */ }
  }
  const later = () => { if (currentTab === "compare") { try { paint(); } catch (e) { /* 이 표가 실패해도 다른 표는 그대로 둔다 */ } } };
  const prev = onShow.compare; onShow.compare = function () { if (prev) prev(); later(); };
  document.addEventListener("click", e => { if (!e.target.closest) return; const go = e.target.closest("#chartNxdGo, .nxdrgo");
    if (e.target.closest("[data-cscope],#cmpPick")) setTimeout(later, 0);
    else if (go) { if (go.dataset.n !== "") setSpan(+go.dataset.n); if (go.dataset.g) setReg(go.dataset.g); if (typeof showTab === "function") showTab("compare"); if (typeof cddGoTo === "function") cddGoTo("cmpNxdBox"); } }, true);   // 차트 탭 "오른 날 · 내린 날 다음 날" 칸의 단추(nextday.js #chartNxdGo, 2026-12-29 19:50): 같은 기간으로 연다. 누른 단추가 다시 그려지며 사라지므로 먼저(capture) 듣는다
  document.addEventListener("books-ready", () => setTimeout(later, 0));
})();
