// secexport.js — 시장 탐색 탭 "섹터 비교"의 "비교 표 내보내기" (2026-12-23 개발 작업). 종목 목록 "목록 내보내기"(xexport.js)의 짝.
// 지금 보는 묶음(섹터별 / 테마별)을 지금 정렬 그대로 글 / 표(CSV)로 만들어 복사한다. 새 계산·추천은 없다 —
// sectors.js 의 paintSectors · paintThemes 가 카드를 그릴 때마다 secExpPaint(kind, 정렬한 줄, 묶음 전체 정보)로 넘긴 값을 옮겨 적을 뿐이다. 저장하는 것은 없다.
// 시장 폭(2026-12-26 개발 작업): breadth.js 가 그릴 때마다 brdNow = {D, span} 를 두고 "brdpaint" 를 알리면, 글에는 "시장 폭" 토막을, 섹터 표(CSV)에는 섹터마다 50일선 위 칸 6개를 더하고,
// "시장 폭 날짜별"은 고른 기간의 날마다 값을 CSV 로 만든다. 셈은 breadth.js 의 brdSum · brdMa · brdUp · brdSplit · brdLine 을 그대로 쓴다(여기서 다시 셈하지 않는다). 시장 폭의 날짜는 종가 기준일과 다를 수 있어 따로 적는다.
// 섹터 흐름(2026-12-26 개발 작업): secturn.js 의 window.sctFor(kind) 값을 글에는 "섹터 흐름"(네 묶음) 토막으로, 표(CSV)에는 맨 뒤 6칸으로 옮겨 적는다. 셈법(시총 가중 · 가운데 값)은 그 칸에서 고른 것을 따른다.
// 섹터 · 테마별 폭(2026-12-26 개발 작업): secbreadth.js 의 window.sbwFor() = {D, ma} 를 받아 글에는 묶음마다 50일선 · 200일선 위 줄, 표(CSV)에는 맨 뒤 11칸, "섹터별(테마별) 폭 날짜별"은 날마다 묶음 비율을 옆으로 펼친 CSV 로 옮긴다.
//   셈은 sbwStat · sbwPct 를 그대로 쓴다. 시장 폭 칸과 따로 이어 받으므로 날짜(width_date)가 다를 수 있다. 날짜별 표의 평균선은 그 칸에서 고른 것(50 · 200)을 따른다.
// 거래대금 · 거래량 몰림(2026-12-29 16:51 개발 작업): sectors.js 가 줄마다 붙인 r.vol(sectorVolume · sectorVolumeAll · themeVolumeAll 값)을 글에는 묶음마다 한 줄, 표(CSV)에는 7칸으로 옮긴다(여기서 다시 셈하지 않음).
// 거래대금이 큰 종목(2026-12-29 18:31 개발 작업): sectors.js 가 줄마다 붙인 r.dvTop(sectorDvTop 값 — 그날 거래대금 큰 3개, 묶음 안 비중 %)을 글에는 거래대금 줄 다음 한 줄, 표(CSV)에는 9칸(1~3번째 티커 · 백만 달러 · %)으로 옮긴다(여기서 다시 셈하지 않음).
// 가운데 절반(2026-12-31 17:31 개발 작업): sectors.js 가 r.ret.r5 · r21 에 붙인 q1 · q3(secQuantile, 회사 8곳 미만이면 null)를 글에는 묶음마다 한 줄, 표(CSV)에는 맨 뒤 6칸(아래 25% · 위 25% · 폭)으로 옮긴다(여기서 다시 셈하지 않음). 글 문구는 secIqrText, 뜻은 SEC_IQR_NOTE(sectors.js).
// 많이 오른 · 내린 회사(2026-12-31 20:10 개발 작업): sectors.js 가 줄마다 붙인 r.mv(secMovesOf 값 — 5 · 21거래일 오른 회사 위 3곳 · 내린 회사 아래 3곳)를 글에만 묶음마다 한 줄로 옮긴다(CSV 열은 늘리지 않음, 여기서 다시 셈하지 않음). 뜻은 SEC_MV_NOTE(sectors.js).
// 안내 문구 XEX_FOOT(xexport.js) · CSV 칸 watchCsvCell(watch.js) · capText(explore.js) · flowShare(sectors.js)를 그대로 쓴다.
const SEXP_FMTS = [["text", "글"], ["csv", "표(CSV)"], ["brd", "시장 폭 날짜별"], ["wid", "섹터별 폭 날짜별"]];
const sexpNum = v => typeof v === "number" && isFinite(v);
// 줄 하나의 거래대금 줄(글). v = r.vol
function sexpVolLine(v) {
  return "거래대금 " + capText(v.dv / 1000) + (sexpNum(v.dvShare) ? " · 전체의 " + v.dvShare.toFixed(1) + "%" : "") + (sexpNum(v.tilt) ? " (시가총액 비중의 " + v.tilt.toFixed(2) + "배)" : "")
    + " · 거래량 배수 가운데 " + (sexpNum(v.vrMed) ? v.vrMed.toFixed(2) + "배" : "–") + " · 평소 2배 이상 " + v.hot + "개" + (v.miss ? " · 값 없음 " + v.miss : "");
}
// 줄 하나의 "그날 거래대금이 큰 종목" 줄(글). top = r.dvTop. 없으면 ""
function sexpDvTopLine(top) {
  if (!top || !top.length) return "";
  return "그날 거래대금이 큰 종목 " + top.map(v => v.sym + " " + capText(v.dv / 1000) + (sexpNum(v.pct) ? "(" + v.pct.toFixed(0) + "%)" : "")).join(" · ");
}
// 표(CSV) 9칸: 1~3번째 [티커, 백만 달러, 묶음 안 %]. 모자라면 빈칸
const SEXP_DVTOP_N = 3;
function sexpDvTopCells(top) {
  const a = [];
  for (let i = 0; i < SEXP_DVTOP_N; i++) { const v = top && top[i]; a.push(v ? v.sym : null, v && sexpNum(v.dv) ? Math.round(v.dv * 100) / 100 : null, v && sexpNum(v.pct) ? Math.round(v.pct * 100) / 100 : null); }
  return a;
}
// 줄 하나의 가운데 절반 6칸(CSV): 5 · 21거래일마다 [아래 25%, 위 25%, 폭 %p]. 회사가 적어 없으면 빈칸
function sexpIqrCells(ret) {
  const a = [], r2 = v => (sexpNum(v) ? Math.round(v * 100) / 100 : null);
  ["r5", "r21"].forEach(k => { const q = ret && ret[k], ok = q && sexpNum(q.q1) && sexpNum(q.q3); a.push(ok ? r2(q.q1) : null, ok ? r2(q.q3) : null, ok ? r2(q.q3 - q.q1) : null); });
  return a;
}
// 줄 하나의 가운데 절반 줄(글). 둘 다 없으면 ""
function sexpIqrLine(ret) {
  if (!ret || typeof secIqrText !== "function") return "";
  return [["r5", "5거래일"], ["r21", "21거래일"]].map(([k, w]) => { const t = secIqrText(ret[k]); return t ? w + " " + t : ""; }).filter(Boolean).join(" · ");
}
// ── 섹터 · 테마 "전체 대비"(2026-12-31 18:10 개발 작업 추가 — 17:50 회차 남은 일) ──
// sectors.js 가 섹터 줄에도 붙인 r.rel {r5, r21}(secRelOf = 섹터 가중 수익률 − 수집 주식 전체 가중 수익률, %p)을 글 · CSV 로 옮긴다(여기서 다시 셈하지 않음).
// 섹터 CSV 는 열 위치를 지키려고 맨 뒤 2열(d5_vs_all_pp · d21_vs_all_pp), 테마 CSV 는 원래 자리 그대로.
const SEXP_REL_NOTE = "'전체 대비'는 그 묶음의 시가총액 가중 수익률에서 수집 주식 전체의 시가총액 가중 수익률을 뺀 값(%p). +면 그 기간 전체보다 더 올랐거나 덜 내렸다는 뜻이며, 지난 등락의 차이일 뿐 앞으로의 강약을 뜻하지 않음.";
function sexpRelHas(rel) { return !!rel && (sexpNum(rel.r5) || sexpNum(rel.r21)); }
function sexpRelCells(rel) { const r2 = v => (sexpNum(v) ? Math.round(v * 100) / 100 : null); return [r2(rel && rel.r5), r2(rel && rel.r21)]; }
// ── 많이 오른 · 내린 회사 줄(글, 2026-12-31 20:10 개발 작업 추가 — 19:50 회차 남은 일) ──
// mv = r.mv {r5: {up, dn, n} | null, r21: …} → "5거래일 오름 A +5.0% · B +3.0% / 내림 Z −7.0% · 21거래일 …". 오름 · 내림이 비면 "없음", 둘 다 null 이면 ""
function sexpMvLine(mv) {
  if (!mv || (!mv.r5 && !mv.r21)) return "";
  const one = xs => (!xs || !xs.length ? "없음" : xs.map(x => x.sym + " " + sexpPct(x.v)).join(" · "));
  return [["r5", "5거래일"], ["r21", "21거래일"]].map(([k, w]) => { const m = mv[k]; return m ? w + " 오름 " + one(m.up) + " / 내림 " + one(m.dn) : ""; }).filter(Boolean).join(" · ");
}
function sexpPct(v, unit) { return sexpNum(v) ? (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(1) + (unit || "%") : "–"; }
const SEXP_FEW = 10, sexpR2 = v => (sexpNum(v) ? Math.round(v * 100) / 100 : null);   // 10 = 시장 폭 칸과 같은 경계(종목이 적으면 비율을 내지 않는다)
// 섹터 하나의 50일선 위: {q: [위, 셀 수 있는 수], pc, ago, df} | null
function sexpBrdSec(D, id) {
  const q = D && D.sec && D.sec[id]; if (!q || !q[1]) return null;
  const o = (D.sec_ago || {})[id], few = q[1] < SEXP_FEW, pc = few ? null : q[0] / q[1] * 100, ago = few || !o || !o[1] ? null : o[0] / o[1] * 100;
  return { q, pc, ago, df: ago == null ? null : pc - ago };
}
// 글에 넣을 시장 폭 토막. b = {D, span}
function sexpBrdLines(b) {
  const D = b.D, A = brdSum(D.rows), l = A.last, R = b.span ? D.rows.slice(-b.span) : D.rows, Z = brdSplit(R), p = v => (v == null ? "–" : Math.round(v) + "%"), pp = v => (v == null ? "–" : sexpPct(v, "%p"));
  return ["시장 폭 — " + D.as_of + " 종가 기준 · 주식 " + D.total + "개",
    "   그날 오른 종목 " + p(A.up) + " (오름 " + l[1] + " · 내림 " + l[2] + (l[3] ? " · 그대로 " + l[3] : "") + ")",
    "   50일 평균선 위 " + p(A.ma) + " (" + l[5] + "/" + l[4] + ") · 5거래일 전보다 " + pp(A.d5) + " · 21거래일 전보다 " + pp(A.d21),
    "   " + R[0][0] + " 뒤 " + Z.n + "거래일 가운데 SPY 는 올랐는데 내린 종목이 더 많았던 날 " + Z.a.length + "일 · 그 반대 " + Z.b.length + "일"];
}
// 고른 기간의 날마다 값(오래된 날이 위). ad_line · spy_from_first_pct 는 첫 줄이 0
function sexpBrdDaily(b) {
  const R = b.span ? b.D.rows.slice(-b.span) : b.D.rows, Q = brdLine(R), out = [["date", "stocks_up", "stocks_down", "stocks_flat", "up_pct", "above_ma50", "ma50_countable", "above_ma50_pct", "ad_line", "spy_close", "spy_from_first_pct"]];
  R.forEach((r, i) => out.push([r[0], r[1], r[2], r[3], sexpR2(brdUp(r)), r[5], r[4], sexpR2(brdMa(r)), Q.ad[i], r[6], sexpR2(Q.spy[i])]));
  return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
}
// 묶음 하나의 폭: {50: {v 비율, n [위, 셀 수 있는 수], d21, gap 전체와의 차이}, 200: …} | null. W = {D, ma}
function sexpWidOf(W, theme, id) {
  const g = W && W.D[theme ? "theme" : "sector"][id]; if (!g) return null; const o = {};
  [50, 200].forEach(w => { const s = sbwStat(g[w], W.D.all[w]); o[w] = { v: s.v, n: s.n, d21: s.d21, gap: s.gap }; }); return o;
}
// 글에 넣을 폭 줄. ws = 적을 평균선
function sexpWidLine(z, ws) {
  return ws.map(w => { const q = z[w]; return w + "일선 위 " + q.n[0] + "/" + q.n[1] + (q.v == null ? " (종목이 적어 비율 없음)" : " (" + Math.round(q.v) + "%, 21거래일 전보다 " + sexpPct(q.d21, "%p") + ", 전체보다 " + sexpPct(q.gap, "%p") + ")"); });
}
// 날마다 묶음별 비율(오래된 날이 위). cols = [[id, 이름], …](지금 정렬 차례) → {csv, days, cols 넣은 수, few 셀 수 있는 종목이 적어 뺀 이름들}
function sexpWidDaily(W, theme, cols) {
  const D = W.D, G = D[theme ? "theme" : "sector"], C = [["전체", D.all[W.ma].map(sbwPct)]], few = [];
  cols.forEach(([id, name]) => { if (!G[id]) return; const P = G[id][W.ma].map(sbwPct); if (P.every(v => v == null)) few.push(name); else C.push([name, P]); });
  const out = [["date"].concat(C.map(c => c[0] + "_above_ma" + W.ma + "_pct"))].concat(D.days.map((d, i) => [d].concat(C.map(c => sexpR2(c[1][i])))));
  return { csv: out.map(a => a.map(watchCsvCell).join(",")).join("\n"), days: D.days.length, cols: C.length - 1, few };
}
// 글에 넣을 흐름 토막. t = sctFor(kind), G = SCT_GROUPS(secturn.js)
function sexpTurnLines(t, theme, G) {
  const one = r => r.name + " (" + sexpPct(r.x, "%p") + " \u2192 " + sexpPct(r.y, "%p") + ")", Z = t.rows.filter(r => r.g < 0);
  const L = [(theme ? "테마" : "섹터") + " 흐름 — " + t.date + " 종가 기준 · " + (t.k === "m" ? "회사들의 가운데 값" : "시총 가중") + " · 괄호 = 전체와의 차이(앞 16거래일 \u2192 최근 5거래일)",
    "   수집 주식 전체: 앞 16거래일 " + sexpPct(t.all.a) + " \u2192 최근 5거래일 " + sexpPct(t.all.b)];
  G.forEach((g, i) => { const R = t.rows.filter(r => r.g === i); L.push("   " + g[0] + " " + R.length + "개: " + (R.map(one).join(", ") || "없음")); });
  if (Z.length) L.push("   차이가 0.0%p 인 토막이 있어 묶지 않음: " + Z.map(one).join(", "));
  L.push("   지난 두 토막을 견준 것일 뿐 앞으로도 그런다는 뜻이 아님(검증하지 않음)."); return L;
}
// kind = "sector" | "theme", rows = sectors.js 가 정렬한 줄(ret · rel · flow 가 붙은 채), fmt = "text" | "csv"
// o = {name(row) → 이름, sort 정렬 이름, all {r5, r21} | null, stocks 주식 수, left 테마에 들지 않은 주식 수, date 종가 기준일 | null, capDate, source, brd {D, span} | null, turn sctFor 값 | null, turnG SCT_GROUPS, wid {D, ma} | null}
function secExpText(kind, rows, fmt, o) {
  if (!rows || !rows.length) return "";
  const theme = kind === "theme", D = [["r5", "5거래일", "d5"], ["r21", "21거래일", "d21"]], has = !!o.date;
  if (fmt === "csv") {
    const r2 = v => (sexpNum(v) ? Math.round(v * 100) / 100 : null);
    const head = ["group", "name", "tickers", "firms", "cap_busd"].concat(theme ? [] : ["cap_share_pct", "median_cap_busd"], ["cap_date", "close_date"]);
    D.forEach(d => head.push(d[2] + "_capweighted_pct", d[2] + "_median_pct", d[2] + "_firms_up", d[2] + "_firms_down", d[2] + "_firms_missing"));
    if (theme) head.push("d5_vs_all_pp", "d21_vs_all_pp");
    head.push("tickers_all_up", "tickers_all_down", "tickers_d21down_d5up", "tickers_d21up_d5down", "tickers_missing", "largest");
    const V = rows.some(r => r.vol !== undefined); if (V) head.push("day_dollar_volume_musd", "dollar_volume_share_pct", "dollar_volume_vs_cap_share_x", "volume_ratio_median", "tickers_volume_ge2x", "volume_tickers", "volume_missing");
    if (V) for (let i = 1; i <= SEXP_DVTOP_N; i++) head.push("dv_top" + i + "_ticker", "dv_top" + i + "_musd", "dv_top" + i + "_share_pct");
    const B = !theme && o.brd ? o.brd.D : null; if (B) head.push("breadth_date", "above_ma50", "ma50_countable", "above_ma50_pct", "above_ma50_pct_21d_ago", "above_ma50_diff_pp");
    const T = o.turn || null; if (T) head.push("turn_basis", "prev16d_pct", "last5d_pct", "prev16d_vs_all_pp", "last5d_vs_all_pp", "turn_group");
    const W = o.wid || null; if (W) { head.push("width_date"); [50, 200].forEach(w => ["_above", "_countable", "_pct", "_diff21d_pp", "_vs_all_pp"].forEach(k => head.push("width_ma" + w + k))); }
    head.push("d5_middle_half_low_pct", "d5_middle_half_high_pct", "d5_middle_half_width_pp", "d21_middle_half_low_pct", "d21_middle_half_high_pct", "d21_middle_half_width_pp");
    if (!theme) head.push("d5_vs_all_pp", "d21_vs_all_pp");   // 섹터 전체 대비(2026-12-31 18:10) — 기존 열 위치를 지키려고 맨 뒤에(테마는 원래 자리)
    const out = [head];
    rows.forEach(r => {
      const a = [theme ? "테마" : "섹터", o.name(r), r.n, r.firms, r2(r.cap)].concat(theme ? [] : [r2(r.share), r2(r.median)], [o.capDate || null, has ? o.date : null]);
      D.forEach(d => { const q = r.ret && r.ret[d[0]]; a.push.apply(a, q ? [r2(q.wavg), r2(q.median), q.up, q.down, q.miss] : [null, null, null, null, null]); });
      if (theme) a.push(r2(r.rel && r.rel.r5), r2(r.rel && r.rel.r21));
      const f = r.flow; a.push.apply(a, f ? [f.up3, f.dn3, f.dnup, f.updn, f.miss] : [null, null, null, null, null]);
      a.push((r.top || []).map(x => x.sym).join(" "));
      if (V) { const v = r.vol; a.push.apply(a, v ? [r2(v.dv), r2(v.dvShare), r2(v.tilt), r2(v.vrMed), v.hot, v.n, v.miss] : [null, null, null, null, null, null, null]); a.push.apply(a, sexpDvTopCells(r.dvTop)); }
      if (B) { const z = sexpBrdSec(B, r.id); a.push.apply(a, z ? [B.as_of, z.q[0], z.q[1], r2(z.pc), r2(z.ago), r2(z.df)] : [null, null, null, null, null, null]); }
      if (T) { const z = T.rows.find(v => v.id === r.id); a.push.apply(a, z ? [T.k === "m" ? "median" : "capweighted", r2(z.a), r2(z.b), r2(z.x), r2(z.y), z.g < 0 ? null : o.turnG[z.g][0]] : [null, null, null, null, null, null]); }
      if (W) { const z = sexpWidOf(W, theme, r.id); a.push(z ? W.D.as_of : null); [50, 200].forEach(w => { const q = z && z[w]; a.push.apply(a, q ? [q.n[0], q.n[1], r2(q.v), r2(q.d21), r2(q.gap)] : [null, null, null, null, null]); }); }
      a.push.apply(a, sexpIqrCells(r.ret));
      if (!theme) a.push.apply(a, sexpRelCells(r.rel));
      out.push(a);
    });
    return out.map(a => a.map(watchCsvCell).join(",")).join("\n");
  }
  const L = ["미국 주식 " + (theme ? "테마" : "섹터") + " 비교 — " + o.sort,
    (theme ? "테마 " : "섹터 묶음 ") + rows.length + "개 · 수집된 주식 " + o.stocks + "개" + (theme && o.left ? " 가운데 테마에 들지 않은 " + o.left + "개 빼고" : "") + " · " + (has ? o.date + " 종가 기준 · 실시간 아님" : "시세 요약 없음")];
  if (o.all) L.push("수집 주식 전체(시가총액 가중): " + D.map(d => d[1] + " " + sexpPct(o.all[d[0]] && o.all[d[0]].wavg)).join(" · "));
  if (o.brd) L.push.apply(L, [""].concat(sexpBrdLines(o.brd)));
  if (o.turn) L.push.apply(L, [""].concat(sexpTurnLines(o.turn, theme, o.turnG)));
  if (o.wid) { const q = o.wid.D.all, one = w => { const s = sbwStat(q[w], q[w]); return w + "일선 위 " + s.n[0] + "/" + s.n[1] + (s.v == null ? "" : " (" + Math.round(s.v) + "%, 21거래일 전보다 " + sexpPct(s.d21, "%p") + ")"); }; L.push("", (theme ? "테마" : "섹터") + "별 폭 — " + o.wid.D.as_of + " 종가 기준 · 전체 " + one(50) + " · " + one(200) + " · " + (theme ? "테마" : "섹터") + "마다 값은 아래 목록에"); }
  L.push("");
  rows.forEach((r, i) => {
    L.push((i + 1) + ". " + o.name(r) + " — 종목 " + r.n + "개 · 시총 합 " + capText(r.cap) + (theme || !sexpNum(r.share) ? "" : " (" + r.share.toFixed(1) + "%)"));
    if (r.ret) L.push("   " + D.map(d => { const q = r.ret[d[0]]; return q ? d[1] + " " + sexpPct(q.wavg) + "(가운데 " + sexpPct(q.median) + (r.rel && sexpNum(r.rel[d[0]]) ? ", 전체 대비 " + sexpPct(r.rel[d[0]], "%p") : "") + ")" : d[1] + " 값 없음"; }).join(" · "));
    const iq = sexpIqrLine(r.ret); if (iq) L.push("   " + iq);
    const mvl = sexpMvLine(r.mv); if (mvl) L.push("   많이 오른 · 내린 회사 " + mvl);
    const f = r.flow; if (f && f.all > f.miss) L.push("   모두 오름 " + f.up3 + " · 모두 내림 " + f.dn3 + " (견준 종목 " + (f.all - f.miss) + "개)");
    const z = !theme && o.brd ? sexpBrdSec(o.brd.D, r.id) : null; if (z) L.push("   50일선 위 " + z.q[0] + "/" + z.q[1] + (z.pc == null ? " (종목이 적어 비율 없음)" : " (" + Math.round(z.pc) + "%" + (z.df == null ? "" : ", 21거래일 전보다 " + sexpPct(z.df, "%p")) + ")"));
    const wz = o.wid ? sexpWidOf(o.wid, theme, r.id) : null; if (wz) sexpWidLine(wz, z && o.brd.D.as_of === o.wid.D.as_of ? [200] : [50, 200]).forEach(s => L.push("   " + s + (z && o.brd.D.as_of !== o.wid.D.as_of ? " · " + o.wid.D.as_of + " 종가" : "")));
    if (r.vol) L.push("   " + sexpVolLine(r.vol));
    const dt = r.vol ? sexpDvTopLine(r.dvTop) : ""; if (dt) L.push("   " + dt);
    if (r.top && r.top.length) L.push("   큰 회사 " + r.top.map(x => x.sym).join(" · "));
  });
  L.push("");
  if (has) L.push("수익률은 시가총액 가중 평균(분할 조정, 배당 미반영)이고 '가운데'는 회사들의 가운데 값. '모두'는 하루 · 5거래일 · 21거래일이 모두 같은 방향인 종목 수.");
  if (rows.some(r => sexpRelHas(r.rel))) L.push(SEXP_REL_NOTE);
  if (typeof SEC_IQR_NOTE === "string" && rows.some(r => sexpIqrLine(r.ret))) L.push(SEC_IQR_NOTE.trim() + " 지난 등락의 흩어짐일 뿐 앞으로의 범위가 아님.");
  if (typeof SEC_MV_NOTE === "string" && rows.some(r => sexpMvLine(r.mv))) L.push(SEC_MV_NOTE.trim());
  if (rows.some(r => r.vol)) L.push("거래대금은 " + (has ? o.date + " " : "") + "하루의 종가 × 거래량(근사)을 티커마다 더한 값(주식 종류가 둘인 회사도 둘 다 셈)이고, '시가총액 비중의 몇 배'는 거래대금 비중 ÷ 시가총액 비중. 거래량 배수는 그날 거래량 ÷ 직전 20거래일 평균의 가운데 값, '평소 2배 이상'은 그 배수가 2 이상인 티커 수. 하루치 거래를 센 것일 뿐 돈이 들어오거나 나간 방향, 앞으로의 움직임을 뜻하지 않음." + (rows.some(r => r.vol && r.dvTop && r.dvTop.length) ? " '그날 거래대금이 큰 종목'은 그 묶음 안에서 그날 거래대금이 큰 티커 3개와 묶음 거래대금 합에서 차지한 비율(%)이며 순위 · 추천이 아님." : ""));
  if (o.brd) L.push("50일선 위는 종가가 최근 50거래일 종가 평균보다 높은 종목 수(" + o.brd.D.as_of + " 종가). 지금 지수에 든 종목으로 지난날까지 셈해 지난 비율이 실제보다 높게 나올 수 있음.");
  if (o.wid) L.push((o.brd ? "200일선 위도 같은 방법(최근 200거래일)으로 셈함." : "50일선 · 200일선 위는 종가가 최근 50 · 200거래일 종가 평균보다 높은 종목 수. 지금 지수에 든 종목으로 지난날까지 셈해 지난 비율이 실제보다 높게 나올 수 있음.") + " 셀 수 있는 종목이 " + SEXP_FEW + "개보다 적으면 비율을 내지 않음. 앞으로의 방향을 뜻하지 않음.");
  if (theme) L.push("테마는 산업 이름으로 묶은 것이며 공식 분류가 아닙니다.");
  L.push("순서는 고른 정렬일 뿐 추천 순위가 아닙니다.");
  if (o.capDate) L.push("시가총액 기준일: " + o.capDate);
  if (o.source) L.push("출처: " + o.source);
  L.push(XEX_FOOT);
  return L.join("\n");
}
// 2027-01-02 01:50 개발 작업: "앱으로 보내기"(휴대폰 공유 창). 공유 창 제목 — 묶음 종류 · 지금 정렬 · 묶음 수. 날짜별 표는 그 표 이름만.
// 예: "섹터 비교 표 · 5거래일 수익률 높은 순 · 12개 묶음" / "테마 비교 표 · 8개 테마" / fmt "brd" → "시장 폭 날짜별" / "wid" → "섹터별 폭 날짜별"
function sexpShareTitle(kind, fmt, sort, n) {
  const th = kind === "theme", s = String(sort == null ? "" : sort).replace(/\s+/g, " ").trim(), k = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  if (fmt === "brd") return "시장 폭 날짜별";
  if (fmt === "wid") return (th ? "테마" : "섹터") + "별 폭 날짜별";
  return (th ? "테마" : "섹터") + " 비교 표" + (s ? " · " + s : "") + (k ? " · " + k + (th ? "개 테마" : "개 묶음") : "");
}
// 공유 결과: err 없으면 "ok" · AbortError(공유 창 닫음) "cancel" · 그 밖(막힌 곳 · 공유 기능 없음) "copy". xexport.js xexShareOutcome 과 같은 규칙(그 파일이 없어도 돌게 따로 둠)
function sexpShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
if (typeof module !== "undefined") module.exports = { sexpShareTitle, sexpShareOutcome, SEXP_FMTS, sexpMvLine, sexpVolLine, sexpDvTopLine, sexpDvTopCells, SEXP_DVTOP_N, sexpPct, sexpIqrCells, sexpIqrLine, SEXP_REL_NOTE, sexpRelHas, sexpRelCells, sexpBrdSec, sexpBrdLines, sexpBrdDaily, sexpTurnLines, sexpWidOf, sexpWidLine, sexpWidDaily, secExpText };

let secExpPaint = () => {};
if (typeof document !== "undefined") (() => {
  if (!document.getElementById("xSecView")) return;
  const mk = (tag, id, cls, text) => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const css = mk("style"); css.textContent = "#sexBox{display:flex;flex-direction:column;gap:8px}#sexBox>.wbtn{align-self:flex-start}#sexBox .seg button{min-height:40px}#sexBox .sexa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#sexBox p{overflow-wrap:anywhere}"; document.head.appendChild(css);
  const box = mk("section", "sexBox", "wxbox"), btn = mk("button", "sexBtn", "wbtn", "비교 표 내보내기 ▾"), panel = mk("div", "sexPanel", "wxpanel");
  box.setAttribute("aria-label", "섹터 · 테마 비교 표 내보내기"); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "sexPanel");
  let fmt = "text", now = null;
  const say = mk("span", "sexState", "wqstate"); say.setAttribute("role", "status");
  const seg = mk("div", "", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "내보낼 모양");
  SEXP_FMTS.forEach(([v, w]) => { const b = mk("button", "", "", w); b.dataset.sexf = v; b.setAttribute("aria-pressed", String(v === fmt)); b.addEventListener("click", () => { fmt = v; [...seg.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); fill(); }); seg.appendChild(b); });
  const ta = mk("textarea", "sexText"); ta.readOnly = true; ta.rows = 9; ta.spellcheck = false; ta.setAttribute("aria-label", "내보낼 글");
  const acts = mk("div", "", "sexa"), copy = mk("button", "sexCopy", "wbtn on", "복사"), share = mk("button", "sexShare", "wbtn", "앱으로 보내기"), note = mk("p", "sexNote", "wqnote");
  acts.append(copy, share, say);
  share.hidden = typeof navigator === "undefined" || typeof navigator.share !== "function";   // 공유 기능이 없는 브라우저(대개 PC)에서는 숨김
  let cur = { fmt: "text", sort: "", n: 0 }; panel.append(seg, ta, acts, note); box.append(btn, panel);
  function fill() {
    if (panel.hidden || !now) return;
    const brd = typeof brdNow !== "undefined" ? brdNow : null;
    let turn = null; try { turn = window.sctFor ? window.sctFor(now.kind) : null; } catch (e) { turn = null; }
    let wid = null; try { wid = window.sbwFor ? window.sbwFor() : null; } catch (e) { wid = null; }
    const th = now.kind === "theme", nameOf = r => (th ? r.name : r.id === "none" ? "분류 미확인" : sectorName(r.id) || r.id), wb = seg.querySelector("[data-sexf=wid]"), wl = (th ? "테마" : "섹터") + "별 폭 날짜별"; if (wb.textContent !== wl) wb.textContent = wl;
    const u = X.data, S = X.snapState === "ok" ? X.snap : null, sel = document.getElementById(now.kind === "theme" ? "tSort" : "sSort"), op = sel && sel.selectedOptions[0];
    const src = [S ? "종가 " + String(S.source || "Alpaca").split(" — ")[0] : "", u.source ? "시가총액 " + u.source : ""].filter(Boolean).join(" / ");
    const wd = fmt === "wid" && wid ? sexpWidDaily(wid, th, now.rows.map(r => [r.id, nameOf(r)])) : null;
    const t = fmt === "wid" ? (wd ? wd.csv : "") : fmt === "brd" ? (brd ? sexpBrdDaily(brd) : "") : secExpText(now.kind, now.rows, fmt, { name: nameOf, sort: op ? op.textContent : "", all: now.all, stocks: now.stocks, left: now.left, date: S ? S.as_of : null, capDate: asOfText(u), source: src, brd, turn, turnG: turn ? SCT_GROUPS : null, wid });
    if (ta.value !== t) { ta.value = t; ta.scrollTop = 0; say.textContent = ""; }
    ta.style.whiteSpace = fmt === "text" ? "pre-wrap" : "pre"; copy.disabled = share.disabled = !t;
    cur = { fmt, sort: op ? op.textContent : "", n: now.rows.length };
    if (fmt === "brd") { note.textContent = brd ? "시장 폭 칸에서 고른 기간(" + (brd.span ? "3개월" : "전체") + ") " + (t.split("\n").length - 1) + "거래일 · " + brd.D.as_of + " 종가까지 · 표 프로그램에 붙여 넣을 때. ad_line = 등락선, 비율은 %. 지금 지수에 든 종목으로 지난날까지 셈해 지난 비율이 실제보다 높게 나올 수 있습니다. 출처: Alpaca SIP 일봉(분할 조정 · 배당 미반영)" : "시장 폭 자료가 아직 없습니다. 위 시장 폭 칸이 보인 뒤 다시 눌러 주세요."; return; }
    if (fmt === "wid") { note.textContent = wd ? "날마다 종가가 " + wid.ma + "일선 위인 종목 비율(%) — 전체와 " + (th ? "테마 " : "섹터 ") + wd.cols + "개, " + wd.days + "거래일 · " + wid.D.as_of + " 종가까지. 50일선 · 200일선은 위 '섹터 · 테마별 폭' 칸에서 고른 것을 따릅니다." + (wd.few.length ? " 셀 수 있는 종목이 " + SEXP_FEW + "개보다 적어 뺀 " + (th ? "테마" : "섹터") + ": " + wd.few.join(", ") + "." : "") + " 지금 지수에 든 종목으로 지난날까지 셈해 지난 비율이 실제보다 높게 나올 수 있습니다. 앞으로의 방향을 뜻하지 않습니다. 출처: Alpaca SIP 일봉(분할 조정 · 배당 미반영)" : "섹터 · 테마별 폭 자료가 아직 없습니다. 위 '섹터 · 테마별 폭' 칸이 보인 뒤 다시 눌러 주세요."; return; }
    note.textContent = "지금 정렬 그대로 " + (now.kind === "theme" ? "테마 " : "섹터 묶음 ") + now.rows.length + "개 · " + (S ? S.as_of + " 종가 기준 · 실시간 아님" : "시세 요약이 없어 수익률 · 등락 흐름은 빠짐")
      + (fmt === "csv" ? " · 표 프로그램에 붙여 넣을 때. 수익률은 %, 시가총액은 10억 달러, 거래대금은 백만 달러(dv_top1~3 = 그날 거래대금이 큰 티커 · 백만 달러 · 묶음 안 %), 맨 뒤 middle_half 6칸 = 가운데 절반(회사 등락률 아래 25% · 위 25% · 폭), 없는 값은 빈칸" : " · 기준일 · 출처가 글에 함께 들어감")
      + (brd ? " · 시장 폭은 " + brd.D.as_of + " 종가" : "") + (turn ? " · " + (now.kind === "theme" ? "테마" : "섹터") + " 흐름은 위 칸에서 고른 " + (turn.k === "m" ? "가운데 값" : "시총 가중") : "") + (wid ? " · 섹터 · 테마별 폭은 " + wid.D.as_of + " 종가" : "");
  }
  document.addEventListener("brdpaint", () => { try { fill(); } catch (e) { /* 시장 폭 칸은 그대로 */ } });
  document.addEventListener("sbwpaint", () => { try { fill(); } catch (e) { /* 폭 칸은 그대로 */ } });
  document.addEventListener("sctpaint", () => { try { fill(); } catch (e) { /* 흐름 칸은 그대로 */ } });
  secExpPaint = (kind, rows, info) => {
    now = Object.assign({ kind, rows }, info);
    const list = document.getElementById(kind === "theme" ? "tList" : "sList"); if (list && box.nextElementSibling !== list) list.before(box);
    box.hidden = !rows.length; fill();
  };
  btn.addEventListener("click", () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); btn.textContent = panel.hidden ? "비교 표 내보내기 ▾" : "비교 표 내보내기 접기 ▴"; say.textContent = ""; fill(); });
  const copyText = async t => {
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { ok = false; }
    if (!ok) { try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (e) { ok = false; } }
    return ok;
  };
  copy.addEventListener("click", async () => {
    const t = ta.value; if (!t) return;
    const ok = await copyText(t);
    say.textContent = ok ? "복사했습니다. 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
  // 앱으로 보내기(2027-01-02 01:50): 글상자와 같은 글(고른 모양 그대로)을 휴대폰 공유 창으로. 닫으면 취소 알림만, 막히면 같은 글을 대신 복사
  share.addEventListener("click", async () => {
    const t = ta.value; if (!t) { say.textContent = "보낼 글이 없습니다."; say.className = "wqstate warn"; return; }
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: sexpShareTitle(now && now.kind, cur.fmt, cur.sort, cur.n), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = sexpShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "wqstate ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "wqstate"; return; }
    const ok = await copyText(t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요."; say.className = "wqstate " + (ok ? "ok" : "warn");
  });
})();
