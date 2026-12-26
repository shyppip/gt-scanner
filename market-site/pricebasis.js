// 가격 기준 점검 도구 (고정 규칙 v2.1 3절·4절) — 계산만 하는 함수 모음.
//  - 이 프로젝트의 일봉 기준: "분할 조정, 배당 미조정" (PB_BASIS).
//  - 화면에서는 dayfill.js(빠진 거래일 이어 보기)만 쓴다(2026-12-23 부터 index.html 이 불러옴). 점검 작업·개발 작업은 node 로 require 해서 쓴다:
//      const pb = require("./pricebasis.js");
//  - 숫자를 추정하거나 지어내지 않는다. 대조에 실패하면 ok:false 와 이유를 돌려줄 뿐, 어느 쪽이 맞는지 고르지 않는다.
//  - 전역 이름은 모두 pb·PB 로 시작한다(다른 js 와 겹치지 않게).
const PB_BASIS = "split-adjusted, dividends not adjusted";
const PB_TOL = 0.01;          // 종가 대조 허용 차이(3-3, 3-6)
const PB_RATIO_TOL = 0.001;   // raw÷split 비율이 1 로 보이는 범위(3-5)
const PB_BIG_MOVE = 0.4;      // 전일 대비 40% 이상이면 전체 기간 점검(3-5)

const pbR2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
const pbDay = t => String(t).slice(0, 10);

// CSV 글자(date,open,high,low,close,volume · 최신이 위) → [{d,o,h,l,c,v}] 오래된 날이 앞
function pbParseCsv(text) {
  const lines = String(text).trim().split(/\r?\n/);
  if (lines[0].trim() !== "date,open,high,low,close,volume") throw new Error("CSV 첫 줄 형식이 다릅니다: " + lines[0]);
  const rows = lines.slice(1).filter(s => s.trim()).map(s => {
    const p = s.split(",");
    if (p.length !== 6) throw new Error("칸 수가 6이 아닙니다: " + s);
    const r = { d: p[0], o: +p[1], h: +p[2], l: +p[3], c: +p[4], v: +p[5] };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.d) || [r.o, r.h, r.l, r.c, r.v].some(x => !isFinite(x))) throw new Error("값을 읽지 못했습니다: " + s);
    return r;
  });
  rows.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  return rows;
}
// [{d,o,h,l,c,v}] → CSV 글자(최신이 위, 가격은 소수 둘째 자리, 거래량은 정수)
function pbToCsv(rows) {
  const sorted = rows.slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  return "date,open,high,low,close,volume\n" + sorted.map(r => [r.d, pbR2(r.o).toFixed(2), pbR2(r.h).toFixed(2), pbR2(r.l).toFixed(2), pbR2(r.c).toFixed(2), Math.round(r.v)].join(",")).join("\n") + "\n";
}
// Alpaca 봉 [{t,o,h,l,c,v}] → [{d,o,h,l,c,v}] 오래된 날이 앞(값은 받은 그대로 — 반올림은 CSV 로 쓸 때만)
function pbFromAlpaca(bars) {
  return (bars || []).map(b => ({ d: pbDay(b.t), o: +b.o, h: +b.h, l: +b.l, c: +b.c, v: +b.v })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

// 3-5 분할 감지: 같은 기간의 adjustment=raw 와 adjustment=split 봉을 날짜별로 맞춰 종가 비율(raw÷split)을 본다.
//  비율이 바뀌는 자리마다 분할 1건: { prev_day(분할 전 마지막 거래일), date(분할 반영 첫 거래일), ratio(그 자리의 비율 변화) }
//  예) CRWD 4:1 → 2026-07-01 까지 비율 4, 2026-07-02 부터 1 → { prev_day:"2026-07-01", date:"2026-07-02", ratio:4 }
//  역분할(1:10)은 ratio 0.1 로 나온다. 두 번 분할했으면 2건이 나온다.
function pbDetectSplits(rawRows, splitRows) {
  const adj = new Map(splitRows.map(r => [r.d, r.c]));
  const pairs = rawRows.filter(r => adj.has(r.d) && adj.get(r.d) > 0 && r.c > 0).map(r => ({ d: r.d, q: r.c / adj.get(r.d) }));
  const only_raw = rawRows.filter(r => !adj.has(r.d)).length, only_split = splitRows.length - (rawRows.length - only_raw);
  const splits = [];
  for (let i = 1; i < pairs.length; i++) {
    const step = pairs[i - 1].q / pairs[i].q;   // 비율이 그대로면 1
    if (Math.abs(step - 1) > PB_RATIO_TOL) splits.push({ prev_day: pairs[i - 1].d, date: pairs[i].d, ratio: pbRatioClean(step) });
  }
  const last = pairs.length ? pairs[pairs.length - 1].q : null;
  return {
    compared: pairs.length, from: pairs.length ? pairs[0].d : null, to: pairs.length ? pairs[pairs.length - 1].d : null,
    only_raw, only_split,
    last_ratio: last,                                   // 가장 최근 날의 비율 — 1 이 아니면 받은 범위 뒤에 분할이 더 있다는 뜻
    last_ratio_ok: last !== null && Math.abs(last - 1) <= PB_RATIO_TOL,
    splits
  };
}
// 4.0003 → 4, 0.09999 → 0.1 처럼 정수·단순 분수에 아주 가까우면 그 값으로(아니면 소수 6자리)
function pbRatioClean(x) {
  for (let den = 1; den <= 20; den++) {
    const num = Math.round(x * den);
    if (num > 0 && Math.abs(x - num / den) <= 0.002 * Math.max(1, x)) return num / den;
  }
  return Math.round(x * 1e6) / 1e6;
}
// 3-5: 전일 종가 대비 40% 이상 움직인 날 → 전체 기간을 다시 점검해야 한다는 표시일 뿐(분할이라는 뜻은 아님)
function pbBigMoves(rows, limit) {
  const lim = limit == null ? PB_BIG_MOVE : limit, out = [];
  for (let i = 1; i < rows.length; i++) {
    const chg = rows[i].c / rows[i - 1].c - 1;
    if (Math.abs(chg) >= lim - 1e-9) out.push({ date: rows[i].d, prev_day: rows[i - 1].d, chg: Math.round(chg * 1e4) / 1e4 });
  }
  return out;
}

// 3-3 새 행 붙이기 전 대조: 저장본의 가장 최근 n 거래일 종가가 새로 받은 값과 모두 tol 이하로 같아야 붙일 수 있다.
//  돌려주는 값: { ok, reason, checked:[{d,old,neu,diff}], append:[저장본 마지막 날보다 뒤의 새 행] }
function pbOverlapCheck(csvRows, newRows, n, tol) {
  const need = n == null ? 3 : n, lim = tol == null ? PB_TOL : tol;
  if (!csvRows.length) return { ok: false, reason: "저장본이 비어 있음", checked: [], append: [] };
  const neu = new Map(newRows.map(r => [r.d, r]));
  const tail = csvRows.slice(-need), checked = [];
  for (const r of tail) {
    if (!neu.has(r.d)) return { ok: false, reason: "겹치는 날이 모자람(" + r.d + " 없음)", checked, append: [] };
    checked.push({ d: r.d, old: r.c, neu: pbR2(neu.get(r.d).c), diff: Math.round(Math.abs(r.c - pbR2(neu.get(r.d).c)) * 1e4) / 1e4 });
  }
  if (tail.length < need) return { ok: false, reason: "저장본이 " + need + "거래일보다 짧음", checked, append: [] };
  const bad = checked.filter(x => x.diff > lim + 1e-9);
  const lastDay = csvRows[csvRows.length - 1].d;
  const append = newRows.filter(r => r.d > lastDay);
  if (bad.length) return { ok: false, reason: "겹치는 날 종가가 다름: " + bad.map(x => x.d + " " + x.old + " vs " + x.neu).join(", "), checked, append: [] };
  return { ok: true, reason: "", checked, append };
}

// 4절 last_check: 저장본 종가와 다시 받은 종가(둘째 자리 반올림)의 차이 요약
function pbCompareCloses(csvRows, newRows) {
  const neu = new Map(newRows.map(r => [r.d, r.c]));
  let n = 0, max = 0, maxDay = null, missing = 0; const over = [];
  for (const r of csvRows) {
    if (!neu.has(r.d)) { missing++; continue; }
    const diff = Math.abs(r.c - pbR2(neu.get(r.d)));
    n++;
    if (diff > max) { max = diff; maxDay = r.d; }
    if (diff > PB_TOL + 1e-9) over.push({ d: r.d, old: r.c, neu: pbR2(neu.get(r.d)) });
  }
  return { compared: n, missing_in_new: missing, extra_in_new: newRows.length - n, max_close_diff: Math.round(max * 1e4) / 1e4, max_day: maxDay, over };
}
// 봉 모양 검사: 저가 ≤ 시가·종가 ≤ 고가, 거래량 > 0, 날짜 중복 없음
function pbShapeErrors(rows) {
  const out = [], seen = new Set();
  for (const r of rows) {
    if (seen.has(r.d)) out.push(r.d + " 날짜 중복"); seen.add(r.d);
    const e = 0.005 + 1e-9;   // 둘째 자리 반올림 때문에 생기는 0.005 까지는 허용
    if (r.l > Math.min(r.o, r.c) + e) out.push(r.d + " 저가가 시가·종가보다 큼");
    if (r.h < Math.max(r.o, r.c) - e) out.push(r.d + " 고가가 시가·종가보다 작음");
    if (!(r.v > 0)) out.push(r.d + " 거래량 0");
  }
  return out;
}

// 3-6 ④ 분할 재생성 대조. oldRows = 지금 저장본, newRows = adjustment=split 로 다시 받은 것, split = { date(분할 반영 첫 거래일), ratio }
//  조건: 행 수가 기존 이상 · 분할일부터의 종가는 기존과 0.01 이하 차이 · 분할일 전 종가 = 기존 ÷ 비율(0.01 이하) · 봉 모양 · 거래량 > 0
//  통과해야만 올린다. 실패면 기존 저장본을 그대로 둔다(3-6 ⑥).
function pbRegenCheck(oldRows, newRows, split) {
  const fails = [];
  if (!split || !(split.ratio > 0) || !split.date) return { ok: false, fails: ["분할 정보 없음"], pre: 0, post: 0 };
  if (newRows.length < oldRows.length) fails.push("행 수가 줄어듦: " + oldRows.length + " → " + newRows.length);
  const neu = new Map(newRows.map(r => [r.d, r]));
  let pre = 0, post = 0, maxPre = 0, maxPost = 0;
  for (const r of oldRows) {
    const m = neu.get(r.d);
    if (!m) { fails.push(r.d + " 가 새 자료에 없음"); continue; }
    const c = pbR2(m.c);
    if (r.d >= split.date) { post++; const d = Math.abs(c - r.c); if (d > maxPost) maxPost = d; if (d > PB_TOL + 1e-9) fails.push(r.d + " 분할 뒤 종가 다름 " + r.c + " vs " + c); }
    else { pre++; const want = r.c / split.ratio, d = Math.abs(c - want); if (d > maxPre) maxPre = d; if (d > PB_TOL + 1e-9) fails.push(r.d + " 분할 전 종가가 기존÷" + split.ratio + " 과 다름 " + pbR2(want) + " vs " + c); }
  }
  pbShapeErrors(newRows.map(r => ({ d: r.d, o: pbR2(r.o), h: pbR2(r.h), l: pbR2(r.l), c: pbR2(r.c), v: r.v }))).forEach(e => fails.push(e));
  return { ok: fails.length === 0, fails: fails.slice(0, 20), fail_count: fails.length, pre, post, max_pre_diff: Math.round(maxPre * 1e4) / 1e4, max_post_diff: Math.round(maxPost * 1e4) / 1e4 };
}
// 3-6 ② 백업 파일 이름: data/backup/<티커>_<YYYYMMDD-HHMM>.csv (kst = "2026-12-19 02:55")
function pbBackupPath(sym, kst) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(kst);
  if (!m || !/^[A-Z][A-Z0-9.]{0,9}$/.test(sym)) throw new Error("백업 이름을 만들 수 없음");
  return "data/backup/" + sym + "_" + m[1] + m[2] + m[3] + "-" + m[4] + m[5] + ".csv";
}

// 4절 index.json 한 종목 줄에 넣을 기준 기록(기존 필드는 건드리지 않고 이 네 칸만 돌려준다)
//  detect = pbDetectSplits 결과, cmp = pbCompareCloses 결과, known = 이미 적혀 있던 splits(지우지 않는다)
function pbIndexFields(segments, detect, cmp, at_kst, compared_with, known) {
  const splits = (known || []).slice();
  (detect ? detect.splits : []).forEach(s => { if (!splits.some(k => k.date === s.date)) splits.push({ date: s.date, ratio: s.ratio, found_kst: at_kst }); });
  splits.sort((a, b) => (a.date < b.date ? -1 : 1));
  return {
    basis: PB_BASIS,
    segments,
    splits,
    last_check: { at_kst, compared_with, max_close_diff: cmp.max_close_diff, compared_days: cmp.compared, from: detect ? detect.from : null, to: detect ? detect.to : null, split_check: detect ? (detect.last_ratio_ok ? "raw÷split 확인" : "마지막 날 비율이 1 이 아님 — 다시 확인 필요") : "분할 미확인" }
  };
}

if (typeof module !== "undefined") module.exports = { PB_BASIS, PB_TOL, PB_RATIO_TOL, PB_BIG_MOVE, pbR2, pbParseCsv, pbToCsv, pbFromAlpaca, pbDetectSplits, pbRatioClean, pbBigMoves, pbOverlapCheck, pbCompareCloses, pbShapeErrors, pbRegenCheck, pbBackupPath, pbIndexFields };
