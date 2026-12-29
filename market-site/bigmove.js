// bigmove.js — 차트 탭 "크게 오른 날 · 내린 날 뒤" 칸 (2026-12-29 개발 작업).
// 하루 등락률이 그 종목의 "직전 60거래일 하루 등락률 표준편차"의 2배 이상 오르거나(크게 오른 날) 2배 이상 내린(크게 내린 날) 날을 찾고,
// 그날 종가에서 1·5·20거래일 뒤 종가까지 몇 % 움직였는지를 같은 기간 "모든 날"의 같은 거래일 수 뒤 움직임과 나란히 견준다.
// "크게 빠지면 다음 날 되돌린다 · 크게 오르면 더 간다" 같은 흔한 말이 이 종목의 지난 기록에서는 어땠는지를 그대로 세어 보이는 칸이다.
// 기준(표준편차)은 그날을 뺀 직전 60거래일만으로 셈한다(그날 · 뒤의 날을 쓰지 않음). 60일 · 2배는 널리 쓰는 관습값으로 고정이며 결과를 보고 바꾸지 않는다(고정 규칙 7-9).
// 고정 퍼센트(예: −5%)가 아니라 종목 자신의 평소 흔들림으로 나누는 까닭: TSLA 의 −5% 와 SPY 의 −5% 는 드문 정도가 크게 다르기 때문.
// 지난 기록을 센 것일 뿐 — 신호 · 확률 · 예측 · 점수 · 매수 · 매도 판단을 만들지 않는다. 커넥터 · db 는 부르지 않는다. 글자는 textContent 로만 넣는다.
// 셈 도구(며칠 뒤 등락 · 겹침 없이 · 윌슨 구간 · 요약)는 rsizone.js 의 rszFwd · rszApart · rszWilson · rszSum 을 그대로 쓴다(rsizone.js 다음에 불러온다).
// bmvRows · bmvRets · bmvZ · bmvDays · bmvTable · bmvEarnSet 은 node 로 테스트할 수 있다(rsizone.js 를 먼저 require).
// (2026-12-29 13:31 개발 작업) "실적 발표 날" 포함 · 빼기 — 빼기를 고르면 실적 발표에 처음 반응한 거래일(장 마감 뒤 발표 = 다음 거래일, 개장 전 · 장중 = 그날,
// earnmove.js emvMoves 와 같은 뜻)을 크게 오른 · 내린 날에서 뺀다. 발표일은 data/earn_days.json(window.emvDays, earnmove.js 가 한 번 받은 것)만 쓴다.
// 발표 기록이 시작된 날보다 옛날 발표는 알 수 없어 빼지 못한다(화면에 그 날짜를 적는다). "모든 날" 기준은 그대로 둔다.
// 2026-12-29 14:10: 칸 아래 "비교 탭에서 관심종목 전체와 보기" 단추(#chartBmvGo, data-n = 기간 · data-s = 쪽 · data-x = 발표 날) — bigcmp.js 가 듣고 비교 탭 "크게 오른 날 · 내린 날 뒤 견주기" 표를 같은 설정으로 연다(bigcmp.js 가 없으면 단추를 그리지 않음).
// 2026-12-29 15:31: 주봉 판 안 단추 #chartBmvWgo(data-s = 쪽) — bigcmp.js 가 듣고 비교 탭 견주기 표를 주봉(끝난 주)으로 연다(bigcmp.js 의 bgcCount 가 없으면 단추 없음)
// 2026-12-29 14:50: 주봉 판(bmvWkTable · #chartBmvWf) — 일봉을 월~금 한 주로 묶고(timeframe.js weeklyOf), 덜 끝난 마지막 주는 뺀 끝난 주만으로
// "한 주 등락이 그 종목의 직전 26주 주간 등락률 표준편차의 2배 이상"인 주를 찾아 1 · 4주 뒤를 모든 주와 견줌. 26주 · 2배는 관습값으로 고정(결과를 보고 고르지 않음).
// 덜 끝난 주 판정은 candle.js cdlWeek · cdlWkFwd 와 같음(마지막 주가 5거래일 미만이고 마지막 거래일이 금요일 전). 실적 발표 날 빼기는 주봉에 쓰지 않음(화면에 적음).
const BMV_W = 60, BMV_K = 2, BMV_HS = [1, 5, 20], BMV_SPANS = [["1년", 252], ["전체", 0]], BMV_NMIN = 10, BMV_LIST = 6;   // 표시용 관습값
const bmvRows = rows => (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && typeof x.d === "string" && isFinite(x.c) && x.c > 0);
// 확정 일봉(오래된 날이 앞) → 날마다 하루 등락률 %(첫날 null)
function bmvRets(R) { return R.map((x, i) => (i ? (x.c / R[i - 1].c - 1) * 100 : null)); }
// 날마다 {r, sd, z}: sd = 그날을 뺀 직전 W 거래일 하루 등락률의 표본 표준편차(n−1), z = r ÷ sd. 직전 W 일이 다 없으면 null
function bmvZ(R, w) {
  const W = w || BMV_W, r = bmvRets(R), out = R.map(() => null);
  for (let i = W + 1; i < R.length; i++) {
    let s = 0; for (let j = i - W; j < i; j++) s += r[j]; const m = s / W; let q = 0; for (let j = i - W; j < i; j++) q += (r[j] - m) * (r[j] - m);
    const sd = Math.sqrt(q / (W - 1)); out[i] = { r: r[i], sd, z: sd > 0 ? r[i] / sd : null };
  }
  return out;
}
// side "dn" = z ≤ −K(크게 내린 날), "up" = z ≥ K(크게 오른 날)의 위치(from 부터)
function bmvDays(Z, side, from, k) { const K = k || BMV_K, out = []; for (let i = Math.max(0, from || 0); i < Z.length; i++) { const v = Z[i]; if (!v || v.z == null) continue; if (side === "up" ? v.z >= K : v.z <= -K) out.push(i); } return out; }
// 실적 발표 반응일의 위치. days = earn_days.json 한 종목의 days, R = bmvRows 결과. → {set: Set(위치), first: 가장 옛 발표일 | null, n: 일봉 안에서 찾은 발표 수}
function bmvEarnSet(days, R) {
  const at = {}, set = new Set(); let first = null, n = 0; (R || []).forEach((x, i) => { at[x.d] = i; });
  (Array.isArray(days) ? days : []).forEach(e => { if (!e || typeof e.d !== "string") return; if (first == null || e.d < first) first = e.d;
    const i = at[e.d]; if (i == null) return; const j = e.when === "after" ? i + 1 : i; if (j >= 1 && j < R.length) { set.add(j); n++; } });
  return { set, first, n };
}
// 한 종목 · 기간 한 벌. span = 최근 거래일 수(0 = 기준을 셀 수 있는 날 전부). skip = 크게 오른 · 내린 날에서 뺄 위치(Set, 선택 — 없으면 예전과 같음)
function bmvTable(rows, span, skip) {
  const R = bmvRows(rows), first = BMV_W + 1, L = R.length - 1;
  if (R.length < first + 1) return { ok: false, R, n: R.length, need: first + 1 };
  const Z = bmvZ(R), from = span ? Math.max(first, R.length - span) : first, all = []; for (let i = from; i <= L; i++) all.push(i);
  const side = k => {
    const raw = bmvDays(Z, k, from), idx = skip && skip.size ? raw.filter(i => !skip.has(i)) : raw, cut = raw.length - idx.length, last = idx.length ? idx[idx.length - 1] : null;
    return { idx, cut, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (R[L].c / R[last].c - 1) * 100,
      hs: BMV_HS.map(h => { const ap = rszApart(idx.filter(i => i + h < R.length), h), as = rszSum(rszFwd(R, ap, h));
        return { h, sp: rszSum(rszFwd(R, idx, h)), apart: as, ci: as.n >= BMV_NMIN ? rszWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= R.length).length }; }) };
  };
  return { ok: true, R, Z, from, total: all.length, now: Z[L], up: side("up"), dn: side("dn"), base: BMV_HS.map(h => rszSum(rszFwd(R, all, h))) };
}
// 주봉 판. rows = 일봉, wf = 일봉 → 주봉 함수(없으면 weeklyOf). → {ok, W(끝난 주), Z, partial, from, total, now(마지막 끝난 주), up, dn, base} (hs 는 BMV_WK_HS 주 뒤)
const BMV_WK_W = 26, BMV_WK_HS = [1, 4];
function bmvWkTable(rows, wf) {
  const R = bmvRows(rows), f = typeof wf === "function" ? wf : typeof weeklyOf === "function" ? weeklyOf : null;
  if (!f) return { ok: false, n: 0, need: BMV_WK_W + 2, nofn: true };
  const W0 = R.length ? f(R) : [], n0 = W0.length, lastW = n0 ? W0[n0 - 1] : null;
  const partial = !!lastW && lastW.days < 5 && new Date(lastW.d + "T00:00:00Z").getUTCDay() < 5, W = partial ? W0.slice(0, n0 - 1) : W0, first = BMV_WK_W + 1, L = W.length - 1;
  if (W.length < first + 1) return { ok: false, W, partial, n: W.length, need: first + 1 };
  const Z = bmvZ(W, BMV_WK_W), all = []; for (let i = first; i <= L; i++) all.push(i);
  const side = k => {
    const idx = bmvDays(Z, k, first), last = idx.length ? idx[idx.length - 1] : null;
    return { idx, last, since: last == null ? null : L - last, after: last == null || last === L ? null : (W[L].c / W[last].c - 1) * 100,
      hs: BMV_WK_HS.map(h => { const ap = rszApart(idx.filter(i => i + h < W.length), h), as = rszSum(rszFwd(W, ap, h));
        return { h, sp: rszSum(rszFwd(W, idx, h)), apart: as, ci: as.n >= BMV_NMIN ? rszWilson(as.up, as.n) : null, wait: idx.filter(i => i + h >= W.length).length }; }) };
  };
  return { ok: true, W, Z, partial, cut: partial ? lastW : null, from: first, total: all.length, now: Z[L], up: side("up"), dn: side("dn"), base: BMV_WK_HS.map(h => rszSum(rszFwd(W, all, h))) };
}
if (typeof module !== "undefined") module.exports = { BMV_W, BMV_K, BMV_HS, BMV_NMIN, BMV_WK_W, BMV_WK_HS, bmvRows, bmvRets, bmvZ, bmvDays, bmvTable, bmvEarnSet, bmvWkTable };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  const KEY = "chart-bmv"; let span = 252, side = "dn", ex = "in", wOpen = false;   // wOpen = 주봉 판 펼침(다시 그려도 유지)
  try { const t = localStorage.getItem(KEY), v = /^\d+\|(up|dn)(\|(in|ex))?$/.test(t || "") ? t.split("|") : []; if (BMV_SPANS.some(x => String(x[1]) === v[0])) span = +v[0]; if (v[1]) side = v[1]; if (v[2]) ex = v[2]; } catch (e) { /* 기본 1년 · 크게 내린 날 · 발표 날 포함 */ }
  const ED = { state: "idle", data: null };   // 실적 발표일(earn_days.json) — "빼기"를 고를 때만 받는다
  function needEarn() {
    if (ED.state !== "idle") return; if (typeof window.emvDays !== "function") { ED.state = "failed"; return; }
    ED.state = "loading"; window.emvDays().then(j => { ED.data = j; ED.state = "ok"; }, () => { ED.state = "failed"; }).then(() => { try { paint(); } catch (e) { /* 다음 그리기에 */ } });
  }
  const earnOf = (s, R) => (ED.state === "ok" && ED.data && ED.data.items && ED.data.items[s] ? bmvEarnSet(ED.data.items[s].days, R) : null);
  const EXS = [["발표 날 포함", "in"], ["발표 날 빼기", "ex"]];
  const pct = v => (v == null ? "–" : (Math.abs(v) < 0.05 ? "" : v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1) + "%");
  const sg = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(1);
  const tone = v => (v == null || Math.abs(v) < 0.05 ? "" : v > 0 ? "up" : "down"), ymd = d => d.slice(2).replace(/-/g, "/"), per = r => (r == null ? "–" : Math.round(r * 100) + "%");
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const SIDES = [["크게 내린 날", "dn"], ["크게 오른 날", "up"]], nameOf = k => (k === "up" ? "크게 오른 날" : "크게 내린 날");
  function make() {
    const st = document.createElement("style"), B = "#chartBmv";
    st.textContent = B + "{align-items:stretch}" + B + " .wbtn{align-self:flex-start}" + B + " .bmvbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .bmvsegs{display:flex;flex-wrap:wrap;gap:8px}" + B + " .seg{align-self:flex-start;background:var(--bg);flex-wrap:wrap}" + B + " .seg button{min-height:40px;padding:6px 12px}"
      + B + " .bmvh{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12.5px;margin:4px 0}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;vertical-align:top;overflow-wrap:anywhere}"
      + B + " thead th{font-size:11.5px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:22%}" + B + " td small," + B + " th small{display:block;font-family:var(--body);font-size:10.5px;font-weight:400;color:var(--muted);line-height:1.35}" + B + " td.bmvm{font-weight:600}"
      + B + " tr[data-on] th{color:var(--ink);font-weight:700}" + B + " details summary{min-height:40px;display:flex;align-items:center;cursor:pointer;color:var(--soft)}" + B + " details summary::before{content:\"▸\";margin-right:6px}" + B + " details[open] summary::before{content:\"▾\"}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartBmv"; box.className = "cdd"; box.setAttribute("aria-label", "크게 오른 날 · 내린 날 뒤 움직임");
    box.addEventListener("click", e => {
      const n = e.target.closest("button[data-bmvn]"), s = e.target.closest("button[data-bmvs]"), x2 = e.target.closest("button[data-bmvx]"); if (!n && !s && !x2) return;
      if (n) span = +n.dataset.bmvn; else if (s) side = s.dataset.bmvs; else ex = x2.dataset.bmvx;
      try { localStorage.setItem(KEY, span + "|" + side + "|" + ex); } catch (x) { /* 기억만 못 함 */ }
      paint(); const f = box.querySelector(n ? '[data-bmvn="' + span + '"]' : s ? '[data-bmvs="' + side + '"]' : '[data-bmvx="' + ex + '"]'); if (f) f.focus({ preventScroll: true });
    });
    return box;
  }
  const segOf = (to, label, list, cur, key) => { const g = add(to, "div", null, "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", label);
    list.forEach(([t, v]) => { const x = add(g, "button", t); x.type = "button"; x.dataset[key] = String(v); x.setAttribute("aria-pressed", String(v === cur)); }); };
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined" || typeof rszFwd !== "function") return;
    const prevEl = ["chartCdl", "chartAdx", "chartAvf", "chartDvw", "chartBdz", "chartRsz"].map(i => document.getElementById(i)).find(Boolean); if (!prevEl || !prevEl.parentNode) return;
    const box = document.getElementById("chartBmv") || make(); if (prevEl.nextElementSibling !== box) prevEl.after(box);
    const sym = state.sym, b = sym ? books[sym] : null; if (!b || !b.rows) { box.hidden = true; box.textContent = ""; return; }
    if (ex === "ex") needEarn();
    const R0 = bmvRows(b.rows), E = ex === "ex" ? earnOf(sym, R0) : null, T = bmvTable(b.rows, span, E ? E.set : null); box.hidden = false; box.textContent = ""; add(box, "b", "크게 오른 날 · 내린 날 뒤 · " + sym);
    if (!T.ok) { add(box, "p", "기록이 모자랍니다", "bmvbig"); add(box, "p", "저장 일봉이 " + T.n + "일뿐이라 평소 흔들림(직전 " + BMV_W + "거래일)을 아직 셀 수 없습니다(" + T.need + "일 이상일 때 셉니다).", "cddw"); return; }
    const R = T.R, L = R.length - 1, N = T.now, big = add(box, "p", ymd(R[L].d) + " 하루 ", "bmvbig");
    add(big, "span", pct(N.r), "num " + tone(N.r)); big.appendChild(document.createTextNode(" · 평소 흔들림의 "));
    add(big, "span", N.z == null ? "–" : sg(N.z) + "배", "num"); big.appendChild(document.createTextNode(N.z == null ? "" : N.z >= BMV_K ? " — 크게 오른 날" : N.z <= -BMV_K ? " — 크게 내린 날" : " — 평소 범위"));
    add(box, "p", "평소 흔들림 = 그날을 뺀 직전 " + BMV_W + "거래일 하루 등락률의 표준편차(" + ymd(R[L].d) + " 기준 ±" + N.sd.toFixed(2) + "%). 하루 등락이 그 " + BMV_K + "배(±" + (N.sd * BMV_K).toFixed(1) + "%) 이상이면 크게 오른 · 내린 날로 셉니다. "
      + (span && T.total === span ? "최근 1년" : span ? "저장된 기록 전체(1년보다 짧음)" : "저장된 전체") + "(" + ymd(R[T.from].d) + " ~ " + ymd(R[L].d) + ", " + T.total + "거래일)에 크게 오른 날 " + T.up.idx.length + "일 · 크게 내린 날 " + T.dn.idx.length + "일.", "cddn");
    const w = add(box, "div", null, "bmvsegs"); segOf(w, "센 기간", BMV_SPANS, span, "bmvn"); segOf(w, "어느 쪽", SIDES, side, "bmvs"); segOf(w, "실적 발표 날", EXS, ex, "bmvx");
    const Q = T[side], lab = nameOf(side);
    if (ex === "ex") {
      if (ED.state === "loading" || ED.state === "idle") add(box, "p", "실적 발표일 파일을 읽는 중입니다 — 지금 표는 발표 날을 포함한 값입니다.", "cddn");
      else if (ED.state === "failed") add(box, "p", "실적 발표일 파일(data/earn_days.json)을 읽지 못해 발표 날을 빼지 못했습니다 — 아래 표는 발표 날을 포함한 값입니다. 페이지를 다시 열어 주세요.", "cddw");
      else if (!E || !E.first) add(box, "p", sym + " 은(는) 실적 발표일 기록이 없어 빼지 못했습니다 — 아래 표는 발표 날을 포함한 값입니다(발표일은 관심종목 주식 일부만 모아 둠).", "cddw");
      else add(box, "p", "실적 발표에 처음 반응한 날(장 마감 뒤 발표는 다음 거래일)을 뺐습니다: " + lab + " " + Q.cut + "일 빠짐 → " + Q.idx.length + "일. 발표 기록은 " + ymd(E.first) + " 발표부터라 그 전 발표 날은 빼지 못했습니다"
        + (R0.length && R0[T.from].d < E.first ? "(센 기간 시작 " + ymd(R0[T.from].d) + " 이 더 이릅니다)." : "(센 기간은 모두 기록 안)."), "cddn");
    }
    if (!Q.idx.length) add(box, "p", "이 기간에는 " + lab + "이 없었습니다. 견줄 기록이 없어 아래에는 모든 날의 움직임만 적습니다.", "cddw");
    else add(box, "p", "가장 최근 " + lab + ": " + ymd(R[Q.last].d) + " (" + pct(T.Z[Q.last].r) + " · 평소의 " + sg(T.Z[Q.last].z) + "배)" + (Q.since ? " — 그 뒤 " + Q.since + "거래일 동안 " + pct(Q.after) + "(" + ymd(R[L].d) + " 종가까지)." : " — 마지막 거래일입니다."), "cddn");
    const t = add(box, "table"); t.setAttribute("aria-label", lab + "과 모든 날의 며칠 뒤 등락");
    const hr = add(add(t, "thead"), "tr"); [["뒤", ""], [lab, "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 날", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(hr, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
    const tb = add(t, "tbody");
    Q.hs.forEach((x, j) => {
      const tr = add(tb, "tr"), th = add(tr, "th", x.h + "거래일"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
      const a = add(tr, "td", pct(x.sp.med), "num bmvm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
      const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < BMV_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
      const base = T.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
    });
    const few = Q.hs.filter(x => x.sp.n && x.apart.n < BMV_NMIN);
    if (few.length) add(box, "p", few.map(x => x.h + "거래일").join("·") + "은 서로 겹치지 않는 날이 " + BMV_NMIN + "번이 안 돼 구간을 계산하지 않았습니다(표본 부족). 이 표만으로 되돌렸다 · 이어졌다를 말하기 어렵습니다.", "cddw");
    // 주봉 판(2026-12-29 14:50) — 끝난 주만, 직전 26주 기준. 고른 쪽(크게 내린 · 오른)을 그대로 따름. 기간 · 발표 날 고르기는 쓰지 않음
    const WT = bmvWkTable(b.rows), wd = add(box, "details"); wd.id = "chartBmvWf"; wd.open = wOpen; wd.addEventListener("toggle", () => { wOpen = wd.open; });
    const wlab = side === "up" ? "크게 오른 주" : "크게 내린 주";
    if (!WT.ok) { add(wd, "summary", "주봉으로 보면 (끝난 주)"); add(wd, "p", WT.nofn ? "주봉을 만드는 함수(timeframe.js)를 읽지 못해 셀 수 없습니다." : "끝난 주가 " + WT.n + "주뿐이라 직전 " + BMV_WK_W + "주 흔들림을 아직 셀 수 없습니다(" + WT.need + "주 이상일 때 셉니다).", "cddw"); }
    else {
      const WW = WT.W, WL = WW.length - 1, WN = WT.now, WQ = WT[side];
      add(wd, "summary", "주봉으로 보면 — " + wlab + " " + WQ.idx.length + "주 (끝난 주 " + WT.total + "주)");
      const wb = add(wd, "p", ymd(WW[WL].d0) + "~" + ymd(WW[WL].d) + " 주 ", "bmvbig"); add(wb, "span", pct(WN.r), "num " + tone(WN.r)); wb.appendChild(document.createTextNode(" · 평소 흔들림의 "));
      add(wb, "span", WN.z == null ? "–" : sg(WN.z) + "배", "num"); wb.appendChild(document.createTextNode(WN.z == null ? "" : WN.z >= BMV_K ? " — 크게 오른 주" : WN.z <= -BMV_K ? " — 크게 내린 주" : " — 평소 범위"));
      add(wd, "p", "주 등락 = 전 주 마지막 종가 → 그 주 마지막 종가. 평소 흔들림 = 그 주를 뺀 직전 " + BMV_WK_W + "주 주간 등락률의 표준편차(±" + WN.sd.toFixed(2) + "%), 그 " + BMV_K + "배(±" + (WN.sd * BMV_K).toFixed(1) + "%) 이상이면 크게 오른 · 내린 주로 셉니다. 센 기간 "
        + ymd(WW[WT.from].d0) + " ~ " + ymd(WW[WL].d) + "(끝난 주 " + WT.total + "주 · 저장된 전체)에 크게 오른 주 " + WT.up.idx.length + "주 · 크게 내린 주 " + WT.dn.idx.length + "주."
        + (WT.cut ? " 마지막 주(" + ymd(WT.cut.d0) + "~" + ymd(WT.cut.d) + ", " + WT.cut.days + "거래일)는 아직 안 끝나 뺐습니다." : ""), "cddn");
      if (!WQ.idx.length) add(wd, "p", "이 기간에는 " + wlab + "가 없었습니다. 아래에는 모든 주의 움직임만 적습니다.", "cddw");
      else add(wd, "p", "가장 최근 " + wlab + ": " + ymd(WW[WQ.last].d0) + "~" + ymd(WW[WQ.last].d) + " (" + pct(WT.Z[WQ.last].r) + " · 평소의 " + sg(WT.Z[WQ.last].z) + "배)" + (WQ.since ? " — 그 뒤 " + WQ.since + "주 동안 " + pct(WQ.after) + "." : " — 마지막 끝난 주입니다."), "cddn");
      const wt = add(wd, "table"); wt.setAttribute("aria-label", wlab + "와 모든 주의 몇 주 뒤 등락");
      const wh = add(add(wt, "thead"), "tr"); [["뒤", ""], [wlab, "가운데 값"], ["오른 비율", "겹침 없이"], ["모든 주", "가운데 · 오른"]].forEach(([a, c]) => { const th = add(wh, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const wtb = add(wt, "tbody");
      WQ.hs.forEach((x, j) => {
        const tr = add(wtb, "tr"), th = add(tr, "th", x.h + "주"); th.scope = "row"; add(th, "small", x.sp.n + "번" + (x.wait ? " · 대기 " + x.wait : ""));
        const a = add(tr, "td", pct(x.sp.med), "num bmvm " + tone(x.sp.med)); add(a, "small", x.sp.n ? "평균 " + pct(x.sp.mean) : "기록 없음");
        const r = add(tr, "td", per(x.sp.ratio), "num"); add(r, "small", !x.sp.n ? "" : x.apart.n < BMV_NMIN ? "표본 부족(" + x.apart.n + "번)" : per(x.apart.ratio) + " (" + per(x.ci[0]) + "~" + per(x.ci[1]) + ")");
        const base = WT.base[j], c = add(tr, "td", pct(base.med), "num " + tone(base.med)); add(c, "small", "오른 " + per(base.ratio) + " · " + base.n + "번");
      });
      if (WQ.idx.length && WQ.idx.length < BMV_NMIN) add(wd, "p", wlab + "가 " + WQ.idx.length + "주뿐이라 표본 부족입니다 — 이 표만으로 되돌렸다 · 이어졌다를 말하기 어렵습니다.", "cddw");
      add(wd, "p", "주봉 판은 저장된 끝난 주 전체만 셉니다(위 1년 · 전체 고르기와 실적 발표 날 빼기는 쓰지 않음 — 발표가 낀 주도 그대로 셈). " + BMV_WK_W + "주 · " + BMV_K + "배는 관습값으로 고정했으며 결과를 보고 고른 값이 아닙니다.", "cddn");
      if (typeof bgcCount === "function") { const wg = add(wd, "button", "비교 탭에서 관심종목 전체 주봉으로 보기", "wbtn"); wg.type = "button"; wg.id = "chartBmvWgo"; wg.dataset.s = side; }   // 2026-12-29 15:31: 누르면 bigcmp.js 가 비교 탭 견주기 표를 "주봉(끝난 주)" · 같은 쪽으로 연다(몇 주 뒤는 그 표에서 고른 값 그대로)
    }
    const ES = ex === "in" && ED.state === "ok" ? earnOf(sym, R) : null;   // 포함일 때 이미 받아 둔 발표일이 있으면 최근 목록에 "실적" 표시
    if (Q.idx.length) {
      const dt = add(box, "details"); add(dt, "summary", "최근 " + lab + " (" + Math.min(BMV_LIST, Q.idx.length) + "일)");
      const t2 = add(dt, "table"); t2.setAttribute("aria-label", "최근 " + lab);
      const h2 = add(add(t2, "thead"), "tr"); [["날", "평소의 몇 배"], ["그날", ""], ["1일 뒤", ""], ["5일 뒤", ""], ["20일 뒤", ""]].forEach(([a, c]) => { const th = add(h2, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb2 = add(t2, "tbody");
      Q.idx.slice(-BMV_LIST).reverse().forEach(i => { const tr = add(tb2, "tr"), th = add(tr, "th", ymd(R[i].d), "num"); th.scope = "row"; add(th, "small", sg(T.Z[i].z) + "배" + (ES && ES.set.has(i) ? " · 실적" : ""));
        add(tr, "td", pct(T.Z[i].r), "num " + tone(T.Z[i].r)); BMV_HS.forEach(h => { const f = i + h < R.length ? (R[i + h].c / R[i].c - 1) * 100 : null; add(tr, "td", f == null ? "아직" : pct(f), "num " + tone(f)); }); });
    }
    const list = typeof stripOrder === "function" ? stripOrder().filter(s => books[s] && books[s].rows) : [];
    if (list.length > 1) {
      add(box, "p", "관심종목을 같은 기간으로 세면", "bmvh"); const t3 = add(box, "table"); t3.setAttribute("aria-label", "관심종목마다 크게 오른 날 · 내린 날 수와 그 뒤 5거래일");
      const h3 = add(add(t3, "thead"), "tr"); [["종목", "거래일"], ["평소 흔들림", "하루 ±"], ["크게 오른", "날 · 5일 뒤"], ["크게 내린", "날 · 5일 뒤"]].forEach(([a, c]) => { const th = add(h3, "th", a); th.scope = "col"; if (c) add(th, "small", c); });
      const tb3 = add(t3, "tbody"); let diff = false;
      list.forEach(s => { const P = s === sym ? T : bmvTable(books[s].rows, span, (() => { const e2 = ex === "ex" ? earnOf(s, bmvRows(books[s].rows)) : null; return e2 ? e2.set : null; })()), tr = add(tb3, "tr"), th = add(tr, "th", s); th.scope = "row"; if (s === sym) tr.dataset.on = "1";
        if (!P.ok) { add(th, "small", P.n + "일"); add(tr, "td", "기록 부족", "").colSpan = 3; diff = true; return; }
        if (P.total !== T.total) diff = true; add(th, "small", P.total + "일"); add(tr, "td", P.now.sd.toFixed(1) + "%", "num");
        ["up", "dn"].forEach(k => { const h5 = P[k].hs[1].sp, c = add(tr, "td", P[k].idx.length + "일", "num"); add(c, "small", h5.n ? "가운데 " + pct(h5.med) : "–"); }); });
      add(box, "p", "관심종목 목록 순서 그대로이며 순위가 아닙니다. 5일 뒤 = 그런 날들의 5거래일 뒤 등락 가운데 값(겹친 날 포함)." + (ex === "ex" && ED.state === "ok" ? " 발표 날 빼기: 발표일 기록이 있는 종목만 빠지고, 없는 종목(ETF 등)은 그대로 셉니다." : "") + (diff ? " 거래일 수가 다른 종목은 기록이 짧아 지나온 시기가 다릅니다." : ""));
    }
    if (typeof bgcCount === "function") { const go = add(box, "button", "비교 탭에서 관심종목 전체와 보기", "wbtn"); go.type = "button"; go.id = "chartBmvGo"; go.dataset.n = String(span); go.dataset.s = side; go.dataset.x = ex; }   // 누르면 bigcmp.js 가 같은 기간 · 쪽 · 발표 날로 비교 탭 표를 연다(2026-12-29 14:10)
    add(box, "small", "하루 등락 = 전일 종가 → 그날 종가. 평소 흔들림 = 그날을 뺀 직전 " + BMV_W + "거래일 하루 등락률의 표준편차(그날 · 뒤의 날을 쓰지 않음). " + BMV_W + "일 · " + BMV_K + "배는 널리 쓰는 관습값으로 고정했으며 이 종목에 맞춰 고른 값이 아닙니다. "
      + "N거래일 뒤 = 그날 종가에서 N거래일 뒤 종가까지의 등락, 모든 날 = 센 기간의 모든 날에서 같은 N거래일 뒤 등락(견줄 기준). \"오른 비율\" 아래 작은 글씨 = 서로 N거래일 이상 떨어진 날만 남겨 센 비율과 95% 윌슨 구간(" + BMV_NMIN + "번 이상일 때만). "
      + "크게 움직인 날은 실적 발표 · 시장 전체 급변 같은 일과 겹쳐 몰려 나오는 일이 많아 서로 독립이 아닙니다. 대기 = 아직 N거래일이 안 지난 날. 발표 날 빼기 = SEC 8-K 항목 2.02 접수 시각으로 정한 실적 발표 첫 반응일(장 마감 뒤 발표는 다음 거래일)을 크게 오른 · 내린 날에서만 뺌(모든 날 기준은 그대로). 저장된 확정 일봉(분할 조정, 배당 미반영) " + R[0].d + " ~ " + R[L].d + " 기준이며 1년 = 최근 252거래일. "
      + "지난 기록을 센 것일 뿐 앞으로의 방향이나 확률이 아니며, 매수 · 매도 추천이 아닙니다.");
  }
  window.paintChartBmv = paint;
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
