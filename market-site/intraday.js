// intraday.js — 차트 탭의 "실시간 차트" 칸 (2026-12-18, 사용자 요청: 화면 안에 실시간 차트).
// 화면이 Twelve Data 커넥터를 직접 부른다(아티팩트 선언의 mcp: "Twelve Data" — get_time_series, get_quote). 분봉은 정규장(미국 동부 09:30~16:00) 것만 온다
// (무료 요금제는 프리·애프터마켓 "봉"을 주지 않는다 — 2026-12-18 확인). 대신 get_quote 가 주는 시간외 가격(extended_price)을 숫자와 점선으로 보여 준다.
// 무료 한도: 1분에 8번, 하루 800번(UTC 자정 = 한국시간 09:00 에 초기화). 장중에는 1분마다 2번(봉 + 시세), 장이 닫혀 있으면 5분마다 1번(시세)만 부른다.
// 커넥터에서 온 글자는 textContent 로만 넣는다. 예측·매수·매도 신호는 만들지 않는다. live.js 다음에 불러온다.
// 계산만 하는 rtParseSeries·rtParseQuote·rtEtMs·rtSession·rtView·rtSma·rtVwap·rtDayStats 는 node 로 require 해서 테스트할 수 있다.
// 2026-12-27 13:50: 저장 일봉 안내가 같은 카드 위 "야간" 줄과 같은 실패 글이면 "위와 같은 까닭" 한 줄로 줄인다(rtDupWhy · dupSay, 까닭 보기는 그대로).
// 2026-12-26 13:50: 봉을 받지 못하면(커넥터 없음 · 한도 · 연결 끊김) 빈 칸 대신 저장 일봉을 그린다(rtSaved · savedNow · paintSaved, #rtSaved 안내 줄). R.rows 에는 넣지 않으므로 봉이 오면 저절로 바뀐다.
// 2026-12-18 15:40: 차트 위 평균선 20(봉 20개 종가 평균)·VWAP 선(켜고 끄기, localStorage "rt-lines")과 마지막 거래일 요약 칸(#rtStats)을 더했다. 커넥터 호출 수는 그대로다.
const RT_SIZES = { "1min": 390, "5min": 156, "15min": 130 }, RT_DAYS = { "1min": 1, "5min": 2, "15min": 5 }, RT_DAY_CAP = 760;

// "datetime;open;high;low;close;volume" 줄들(최신이 위) 또는 {values:[…]} → 오래된 것부터 [{t,o,h,l,c,v}]
function rtParseSeries(payload) {
  let rows = [];
  if (payload && typeof payload === "object") { const vals = Array.isArray(payload.values) ? payload.values : Array.isArray(payload) ? payload : [];
    rows = vals.map(x => ({ t: String(x.datetime || ""), o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.volume || 0 })); }
  else { const text = String(payload == null ? "" : payload).trim();
    if (text[0] === "{" || text[0] === "[") { try { return rtParseSeries(JSON.parse(text)); } catch (e) { return []; } }
    const lines = text.split(/\r?\n/).filter(Boolean), sep = lines[0] && lines[0].indexOf(";") >= 0 ? ";" : ",", head = (lines[0] || "").split(sep).map(s => s.trim().toLowerCase());
    const at = k => head.indexOf(k); if (at("datetime") < 0 || at("close") < 0) return [];
    rows = lines.slice(1).map(line => { const p = line.split(sep); return { t: (p[at("datetime")] || "").trim(), o: +p[at("open")], h: +p[at("high")], l: +p[at("low")], c: +p[at("close")], v: at("volume") >= 0 ? +p[at("volume")] || 0 : 0 }; }); }
  rows = rows.filter(r => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(r.t) && [r.o, r.h, r.l, r.c].every(n => isFinite(n) && n > 0));
  rows.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  return rows;
}
// 시세 한 줄(머리글;값) 또는 객체 → 이름 붙은 값
function rtParseQuote(payload) {
  let o = null;
  if (payload && typeof payload === "object") o = payload;
  else { const text = String(payload == null ? "" : payload).trim();
    if (text[0] === "{") { try { o = JSON.parse(text); } catch (e) { o = null; } }
    else { const lines = text.split(/\r?\n/).filter(Boolean); if (lines.length >= 2 && lines[0].indexOf(";") >= 0) { const h = lines[0].split(";"), v = lines[1].split(";"); o = {}; h.forEach((k, i) => { o[k.trim()] = (v[i] || "").trim(); }); } } }
  if (!o) return null;
  const num = k => { const n = parseFloat(o[k]); return isFinite(n) ? n : null; };
  const q = { price: num("close"), prev: num("previous_close"), pct: num("percent_change"), open: String(o.is_market_open) === "true", day: typeof o.datetime === "string" ? o.datetime.slice(0, 10) : "",
    at: num("last_quote_at"), ext: num("extended_price"), extPct: num("extended_percent_change"), extAt: num("extended_timestamp") };
  if (!(q.price > 0)) return null;
  if (!(q.ext > 0) || !(q.extAt > 0) || (q.at && q.extAt <= q.at)) { q.ext = null; q.extPct = null; q.extAt = null; }   // 정규장 마지막 체결보다 나중 것일 때만 시간외 가격으로 본다
  return q;
}
// 미국 동부 벽시계 "YYYY-MM-DD HH:MM[:SS]" → UTC 밀리초 (서머타임은 그 날짜의 뉴욕 시차로 맞춘다)
function rtEtMs(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(s || ""); if (!m) return NaN;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let off = 5; try { const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false, timeZoneName: "short" }).formatToParts(new Date(guess + 5 * 3600000)); off = p.some(x => x.type === "timeZoneName" && /EDT/.test(x.value)) ? 4 : 5; } catch (e) {}
  return guess + off * 3600000;
}
// 어느 시간대의 가격인지: 뉴욕 시각으로 프리(04:00~09:30)·정규·애프터(16:00~20:00)·야간
function rtSession(ms) {
  let h = 0, mi = 0; try { const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms)); h = +p.find(x => x.type === "hour").value % 24; mi = +p.find(x => x.type === "minute").value; } catch (e) { return ""; }
  const n = h * 60 + mi; return n >= 240 && n < 570 ? "프리마켓" : n >= 570 && n < 960 ? "정규장" : n >= 960 && n < 1200 ? "애프터마켓" : "야간";
}
// 보여 줄 봉: 마지막 거래일부터 days 일치
function rtView(rows, days) { const ds = [...new Set(rows.map(r => r.t.slice(0, 10)))].slice(-days); return rows.filter(r => ds.indexOf(r.t.slice(0, 10)) >= 0); }
// 종가 이동평균: 봉 n개가 쌓인 자리부터 값, 그 앞은 null
function rtSma(rows, n) {
  const out = []; let sum = 0;
  for (let i = 0; i < rows.length; i++) { sum += rows[i].c; if (i >= n) sum -= rows[i - n].c; out.push(i >= n - 1 ? sum / n : null); }
  return out;
}
// VWAP(거래량 가중 평균가): 날마다 첫 봉부터 다시 쌓는다. 봉마다 (고가+저가+종가)/3 × 거래량 을 더해 거래량 합으로 나눈 근사값.
// 그날의 첫 봉이 09:30(정규장 시작)이 아닌 날은 앞부분이 빠진 것이라 계산하지 않는다(null).
function rtVwap(rows) {
  const out = []; let day = "", ok = false, pv = 0, vol = 0;
  for (const r of rows) {
    const d = r.t.slice(0, 10), hm = r.t.slice(11, 16);
    if (d !== day) { day = d; ok = false; pv = 0; vol = 0; }
    if (hm === "09:30") { ok = true; pv = 0; vol = 0; }
    if (hm >= "16:00") ok = false;   // 24시간 봉일 때: 정규장 밖에서는 VWAP 을 그리지 않는다
    if (ok) { pv += (r.h + r.l + r.c) / 3 * r.v; vol += r.v; }
    out.push(ok && vol > 0 ? pv / vol : null);
  }
  return out;
}
// 마지막 거래일의 시가·고가·저가·거래량 합·VWAP (받은 봉으로 계산). 그날 봉이 09:30 부터 있지 않으면 full=false
function rtDayStats(rows) {
  rows = rows.filter(r => { const hm = r.t.slice(11, 16); return hm >= "09:30" && hm < "16:00"; });   // 24시간 봉이 와도 정규장 봉만 센다
  if (!rows.length) return null;
  const day = rows[rows.length - 1].t.slice(0, 10), d = rows.filter(r => r.t.slice(0, 10) === day), vw = rtVwap(d);
  return { day, open: d[0].o, high: Math.max(...d.map(r => r.h)), low: Math.min(...d.map(r => r.l)), last: d[d.length - 1].c, vol: d.reduce((s, r) => s + r.v, 0),
    vwap: vw[vw.length - 1], full: d[0].t.slice(11, 16) === "09:30", bars: d.length };
}
// UTC 밀리초 → 미국 동부 벽시계 "YYYY-MM-DD HH:MM:SS"
const RT_ET_FMT = (() => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); } catch (e) { return null; } })();
function rtEtStr(ms) { if (!RT_ET_FMT || !isFinite(ms)) return ""; return RT_ET_FMT.format(new Date(ms)).replace(",", "").replace(/^(\d{4}-\d{2}-\d{2})\D+(\d{2}:\d{2}:\d{2}).*$/, "$1 $2"); }
// Stock Relay(Alpaca) 봉 답 {ok,status,body:"{bars:{SYM:[{t,o,h,l,c,v}]}}"} → 오래된 것부터 [{t(뉴욕 벽시계),o,h,l,c,v}]. 24시간(프리·정규·애프터·야간) 봉이며 15분 늦다
function rtParseAlpaca(payload, sym) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (!o) return [];
  if (typeof o.body === "string") { if (o.status !== 200) return []; o = js(o.body); if (!o) return []; }
  const bars = o.bars && (o.bars[sym] || o.bars[Object.keys(o.bars)[0]]); if (!Array.isArray(bars)) return [];
  const rows = bars.map(b => ({ t: rtEtStr(Date.parse(b.t)), o: +b.o, h: +b.h, l: +b.l, c: +b.c, v: +b.v || 0 })).filter(r => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(r.t) && [r.o, r.h, r.l, r.c].every(n => isFinite(n) && n > 0));
  rows.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  return rows;
}
// 답이 여러 쪽으로 나뉘어 왔을 때 다음 쪽 표(next_page_token). 없으면 "" (2026-12-24: 1시간봉은 limit 보다 적은 200개쯤에서 끊겨 온다)
function rtNextToken(payload) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  let o = js(payload); if (o && typeof o.body === "string") o = o.status === 200 ? js(o.body) : null;
  return o && typeof o.next_page_token === "string" ? o.next_page_token : "";
}
// 앞서 받은 봉(old)에 새로 받은 봉(fresh)을 잇는다. 같은 시각은 새 값. 둘 사이가 비면(겹치거나 맞닿은 봉이 없으면) null
function rtJoinBars(old, fresh, from) {
  if (!fresh || !fresh.length) return null; const first = fresh[0].t;
  if (!old || !old.length || old[old.length - 1].t < first) return null;
  const at = {}; old.forEach(r => { at[r.t] = r.c; });   // 겹치는 봉의 종가가 20% 넘게 다르면 그 사이 분할로 값의 단위가 바뀐 것 → 섞지 않고 처음부터 다시 받게 한다
  if (fresh.slice(0, -1).some(r => at[r.t] > 0 && Math.abs(r.c / at[r.t] - 1) > 0.2)) return null;
  return old.filter(r => r.t < first && (!from || r.t >= from)).concat(fresh);
}
// 받은 봉 전체의 범위: 첫 봉 시가 → 마지막 봉 종가 등락 %, 가장 높은·낮은 값과 그날. 이웃 봉이 40% 넘게 벌어지면(분할 의심) pct 는 null
function rtSpan(rows) {
  if (!rows || rows.length < 2) return null; let hi = rows[0], lo = rows[0], jump = false;
  rows.forEach((r, i) => { if (r.h > hi.h) hi = r; if (r.l < lo.l) lo = r; if (i && Math.abs(r.o / rows[i - 1].c - 1) >= 0.4) jump = true; });
  const a = rows[0], b = rows[rows.length - 1];
  return { from: a.t.slice(0, 10), to: b.t.slice(0, 10), open: a.o, last: b.c, pct: jump ? null : (b.c / a.o - 1) * 100, high: hi.h, highDay: hi.t.slice(0, 10), low: lo.l, lowDay: lo.t.slice(0, 10), bars: rows.length, jump };
}
// 받은 봉 안에 든 주식 분할(첫 봉 날 뒤 ~ 마지막 봉 날)을 짧은 글로. 봉은 분할 조정 값으로 받으므로 "그 앞 가격은 바꿔 그렸다"는 안내다. 없으면 ""
// splits = data/index.json 의 [{date 분할이 반영된 첫 거래일, ratio 4 면 1주가 4주로, 0.1 이면 10주가 1주로}]. week 면 봉 날짜가 월요일이라 그 주 끝까지 본다
function rtSplitNote(rows, splits, week) {
  if (!rows || !rows.length || !Array.isArray(splits)) return "";
  const a = rows[0].t.slice(0, 10), z = rows[rows.length - 1].t.slice(0, 10), end = week ? new Date(Date.parse(z) + 6 * 86400000).toISOString().slice(0, 10) : z, n = v => String(+v.toFixed(4));
  return splits.filter(s => s && s.ratio > 0 && s.ratio !== 1 && s.date > a && s.date <= end).sort((p, q) => (p.date < q.date ? -1 : 1))
    .map(s => s.date.slice(2).replace(/-/g, "/") + (s.ratio > 1 ? " 분할 반영(앞 가격 ÷ " + n(s.ratio) + ")" : " 병합 반영(앞 가격 × " + n(1 / s.ratio) + ")")).join(" · ");
}
// 뉴욕 벽시계 "HH:MM" → 어느 시간대인지
function rtSesOf(hm) { return hm < "04:00" || hm >= "20:00" ? "야간" : hm < "09:30" ? "프리마켓" : hm < "16:00" ? "정규장" : "애프터마켓"; }
// 마지막 봉이 속한 시간대(야간·프리·정규·애프터)의 고가·저가·거래량 — 받은 24시간 봉으로 계산. 같은 시간대가 끊기지 않고 이어진 구간만 센다
function rtSesStats(rows) {
  if (!rows || !rows.length) return null;
  const name = rtSesOf(rows[rows.length - 1].t.slice(11, 16)); let hi = -Infinity, lo = Infinity, vol = 0, n = 0;
  for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]; if (rtSesOf(r.t.slice(11, 16)) !== name) break; hi = Math.max(hi, r.h); lo = Math.min(lo, r.l); vol += r.v; n++; }
  return { name, high: hi, low: lo, vol, bars: n, from: rows[rows.length - n].t };
}
// 봉을 받지 못했을 때 대신 그릴 저장 일봉(2026-12-26). rows = books 의 [{d,o,h,l,c,v}](오래된 것부터), iv = 고른 기간 단추
// → {all 저장된 전부, n 보일 봉 수, name 기간 이름, to 마지막 날}. 1개월 21 · 1년 252 · 5년은 저장된 전부 · 나머지(분봉 · 5일 · 3개월)는 63거래일. 봉이 2개 미만이면 null
function rtSaved(rows, iv) {
  const all = (rows || []).filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && [r.o, r.h, r.l, r.c].every(v => v > 0)).map(r => ({ t: r.d + " 00:00:00", o: r.o, h: r.h, l: r.l, c: r.c, v: r.v || 0 }));
  if (all.length < 2) return null;
  const want = iv === "1mo" ? 21 : iv === "1y" ? 252 : iv === "5y" ? all.length : 63, n = Math.min(want, all.length);
  return { all, n, name: n < want || iv === "5y" ? n + "거래일 전부" : iv === "1mo" ? "1개월" : iv === "1y" ? "1년" : "3개월", to: all[all.length - 1].t.slice(0, 10) };
}
// 차트 이름표 자리(2026-12-25 15:3x). boxes = 이미 자리를 잡은 네모 [{x0,y0,x1,y1}], 이름표 왼쪽 끝 x · 가운데 y · 폭 w · 높이 h, B = {left, top, bottom}
// 원래 자리가 비었으면 그대로 돌려준다. 겹치면 겹친 네모 바로 위 · 아래 · 왼쪽 가운데 가장 가까운 빈자리(왼쪽으로 가는 것은 0.35 로 셈), 빈자리가 없으면 원래 자리
function rtPlace(boxes, x, y, w, h, B) {
  const hit = (a, b) => boxes.some(t => a < t.x1 && a + w > t.x0 && b - h / 2 < t.y1 && b + h / 2 > t.y0); if (!hit(x, y)) return { x, y };
  let best = null; const ys = [y], xs = [x]; boxes.forEach(t => { ys.push(t.y0 - h / 2 - 1, t.y1 + h / 2 + 1); if (t.x0 - w - 2 < x) xs.push(t.x0 - w - 2); });
  xs.forEach(a => { if (a < B.left) return; ys.forEach(b => { if (b - h / 2 < B.top || b + h / 2 > B.bottom) return; const c = Math.abs(b - y) + Math.abs(a - x) * 0.35; if ((!best || c < best.c - 1e-9) && !hit(a, b)) best = { x: a, y: b, c }; }); });
  return best ? { x: best.x, y: best.y } : { x, y };
}
// 오른쪽 가격 표 두 개가 겹칠 때 먼저 것(마지막 봉 a)을 지금 가격(b)에서 h 만큼 떼어 놓은 가운데 높이. 안 겹치면 a 그대로, 떼어 놓은 자리가 그림 밖이면 반대쪽
function rtTagY(a, b, h, top, bottom) {
  if (b == null || Math.abs(a - b) >= h) return a; const s = a > b ? 1 : -1, y = b + s * h; return y - h / 2 < top || y + h / 2 > bottom ? b - s * h : y;
}
// 같은 카드 위 "야간" 줄과 저장 일봉 안내가 같은 실패 글이면 true(2026-12-27 13:50). onSay = #onLine 의 짧은 글("야간 · …"), mine = 저장 일봉 안내의 짧은 글.
//  앞의 "야간 · " · 끝 마침표와 띄어쓰기만 무시하고 똑같을 때만. 다른 까닭(한도 vs 끊김 등)이면 false 라 두 줄 모두 그대로 보인다
const RT_DUP_SAY = "실시간 봉도 위와 같은 까닭으로 받지 못했습니다";   // 할 일은 바로 아래 "새로 고침" 단추 · 줄이지 않은 글(까닭 보기)에 있음
function rtDupWhy(onSay, mine) {
  const n = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim().replace(/^야간 · /, "").replace(/[.\s]+$/, "");
  const a = n(onSay), b = n(mine); return !!a && !!b && a === b && !/받는 중|불러오는 중|아직 받지 않았/.test(b);
}
if (typeof module !== "undefined") module.exports = { rtDupWhy, RT_DUP_SAY, rtSaved, rtPlace, rtTagY, rtParseSeries, rtParseQuote, rtEtMs, rtSession, rtView, rtSma, rtVwap, rtDayStats, rtEtStr, rtParseAlpaca, rtNextToken, rtJoinBars, rtSpan, rtSplitNote, rtSesOf, rtSesStats };

if (typeof document !== "undefined") (function () {
  const $id = id => document.getElementById(id), box = $id("rtBox"), cv = $id("rtCv"); if (!box || !cv) return;
  const SERVER = "Twelve Data", KEY_N = "rt-calls", KEY_IV = "rt-iv", KEY_AUTO = "rt-auto", KEY_LINES = "rt-lines", MA_N = 20, KEY_MODE = "rt-mode", RELAY = "Stock Relay", AL_TF = { "1min": "1Min", "5min": "5Min", "15min": "15Min", "5d": "30Min", "1mo": "1Hour", "3mo": "1Day", "1y": "1Day", "5y": "1Week" }, AL_N = { "1min": 360, "5min": 300, "15min": 300, "5d": 300, "1mo": 1000, "3mo": 66, "1y": 255, "5y": 262 },
    AL_BACK = { "1min": 12, "5min": 12, "15min": 12, "5d": 9, "1mo": 31, "3mo": 100, "1y": 372, "5y": 1840 }, AL_PAGES = 6, LONG = { "5d": 1, "1mo": 1, "3mo": 1, "1y": 1, "5y": 1 }, DAILY = { "3mo": 1, "1y": 1, "5y": 1 };   // 기간 버튼(5일·1개월·3개월·1년·5년)은 Stock Relay 봉으로만 그린다
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const R = { sym: null, iv: AL_TF[read(KEY_IV, "5min")] ? read(KEY_IV, "5min") : "5min", rows: [], q: null, at: 0, seriesAt: 0, busy: false, stop: "", hover: -1, short: "", moAt: 0, started: false, mode: read(KEY_MODE, "all") === "reg" ? "reg" : "all", src: "", alFail: "", alWhy: "", fail: "", why: "", said: "", lines: Object.assign({ ma5: false, ma10: false, ma: true, vwap: true }, read(KEY_LINES, {})) };
  if (LONG[R.iv]) R.mode = "all";
  const kst = (ms, withDay) => { const k = new Date(ms + 9 * 3600000), p = n => String(n).padStart(2, "0"); return (withDay ? p(k.getUTCMonth() + 1) + "/" + p(k.getUTCDate()) + " " : "") + p(k.getUTCHours()) + ":" + p(k.getUTCMinutes()); };
  const money = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signed = v => (v < 0 ? "\u2212" : "+") + Math.abs(v).toFixed(2) + "%";
  const text = (id, t, cls) => { const el = $id(id); if (!el) return; el.textContent = t; if (cls != null) el.className = cls; };
  function calls(add) { const day = new Date().toISOString().slice(0, 10); let c = read(KEY_N, null); if (!c || c.day !== day) c = { day, n: 0 }; if (add) { c.n += add; write(KEY_N, c); } return c.n; }
  const auto = $id("rtAuto"); if (auto) { auto.checked = read(KEY_AUTO, true) !== false; auto.addEventListener("change", () => { write(KEY_AUTO, auto.checked); note(); if (auto.checked) tick(); }); }

  // 24시간 봉을 못 받았는데 다른 봉은 그려 둔 때(2026-12-26 16:32 회차): 차트 바로 아래에 짧은 안내 한 줄 + "다시 받기" · "까닭 보기"(topbar.js). 예전에는 맨 아래 출처 글 앞에 긴 까닭이 붙었다
  function alBox() {
    const on = R.mode === "all" && !!R.alFail && R.rows.length > 0 && typeof tpbPut === "function"; let el = $id("rtAlWhy");
    if (!el) { if (!on) return; el = document.createElement("div"); el.id = "rtAlWhy"; el.className = "notice"; cv.after(el); }
    el.hidden = !on; if (on) tpbPut(el, R.alWhy, "", R.src === "al" ? "24시간 봉을 새로 받지 못해 앞서 받은 봉입니다 · " : "24시간 봉 대신 정규장 봉입니다 · ", () => load(true, true));
  }
  function note(extra) {
    if (extra) R.said = extra; alBox();
    if (R.mode === "all" && R.src === "al") { text("rtNote", (extra ? extra + " " : "") + (DAILY[R.iv] ? "긴 기간 차트는 같은 티커를 예전에 다른 회사가 썼다면 옛 구간이 그 회사 값일 수 있습니다. " : "") + "24시간 봉(프리·정규·애프터·야간) 출처: 직접 만든 Stock Relay 커넥터(Alpaca 무료 자료). 봉은 15분 늦게 옵니다. 옅게 칠한 곳이 정규장 밖입니다. 주식 분할이 있었으면 그 앞 가격도 지금 1주 기준으로 바꿔 보입니다. 주황 점선은 지금 가격(정규장: Twelve Data 실시간, 야간: 참고 호가, 프리·애프터: 시간외 가격)이고, 없으면 봉의 마지막 값(15분 전)이 가장 최근 값입니다. "
      + (auto && auto.checked ? "거래가 있는 동안 1분마다 새로 받습니다." : "자동 갱신이 꺼져 있습니다.") + " 매수·매도 추천이 아닙니다."); return; }
    const n = calls(0), every = R.q && R.q.open ? "장중이라 1분마다 새로 받습니다." : "정규장이 닫혀 있어 봉은 그대로이고, 시간외 가격만 5분마다 확인합니다.";
    text("rtNote", (extra ? extra + " " : "") + "출처 Twelve Data(무료 요금제). 봉은 정규장(한국시간 23:30~06:00, 서머타임 때 22:30~05:00) 것만 오고, 프리·애프터마켓은 가격 숫자와 점선으로만 보입니다. 야간 거래 가격은 오지 않습니다. "
      + (auto && auto.checked ? every : "자동 갱신이 꺼져 있습니다.") + " 오늘 이 기기에서 부른 횟수 " + n + "번(하루 800번까지, 한국시간 09:00 에 초기화). 매수·매도 추천이 아닙니다.");
  }
  // 받은 값이 어떤 모양인지 짧게(문제 찾기용). 글자 그대로 화면에 textContent 로만 넣는다
  const shape = v => { try { const t = typeof v === "string" ? v : JSON.stringify(v); return (Array.isArray(v) ? "array" : typeof v) + " · " + String(t).replace(/\s+/g, " ").slice(0, 90); } catch (e) { return typeof v; } };
  function reason(e) {
    const c = e && e.code ? String(e.code) : "";
    if (typeof connWhy === "function" && c) return connWhy("Twelve Data", e, { again: "새로 고침을 누르면" });   // 한 형식 안내(ui.js ⑦). 없으면 아래 예전 문구
    if (c === "server_not_connected") return "Twelve Data 커넥터가 연결돼 있지 않습니다. Claude 의 커넥터 설정에서 연결해 주세요.";
    if (c === "needs_reauth") return "Twelve Data 연결이 만료됐습니다. Claude 의 커넥터 설정에서 다시 연결해 주세요.";
    if (c === "consent_denied" || c === "user_denied" || c === "cancelled" || c === "not_granted") return "허용하지 않아 불러오지 않았습니다. 새로 고침을 누르면 다시 묻습니다.";
    if (c === "blocked_by_policy") return "이 계정의 설정 때문에 이 화면에서는 커넥터를 쓸 수 없습니다.";
    if (c === "rate_limited") return "너무 자주 불렀습니다(1분에 8번까지). 1분 뒤 다시 받습니다.";
    return "시세를 불러오지 못했습니다 (" + (c || "코드 없음") + (e && e.message ? ": " + String(e.message).slice(0, 90) : "") + "). 잠시 뒤 다시 받습니다.";
  }

  addEventListener("spd-ready", () => { if (R.q) paintHead(); });
  function paintHead() {
    const q = R.q, sym = R.sym || "";
    text("rtSym", sym);
    if (!q) { text("rtPrice", ""); text("rtChg", "", "num"); $id("rtExt").hidden = true; text("rtState", R.busy ? "불러오는 중…" : ""); return; }
    text("rtPrice", money(q.price));
    let pct = q.pct != null ? q.pct : q.prev ? (q.price / q.prev - 1) * 100 : null, spn = "";
    const spv = (p, r) => (typeof window.spdView === "function" && p > 0 && r > 0 ? window.spdView(sym, p, r) : null), s1 = pct == null ? null : spv(q.price, q.prev || q.price / (1 + pct / 100));   // 분할 첫날 바로잡기(splitday.js)
    if (s1 && (s1.fix || s1.note)) { pct = s1.pct; spn = s1.note; }
    text("rtChg", pct == null ? spn : signed(pct) + " 전일 대비" + (spn ? " · " + spn : ""), "num " + (pct < 0 ? "down" : "up"));
    const ext = $id("rtExt");
    if (q.ext) { let ep = q.extPct != null ? q.extPct : (q.ext / q.price - 1) * 100, epn = ""; const ses = rtSession(q.extAt * 1000), s2 = spv(q.ext, q.price); if (s2 && (s2.fix || s2.note)) { ep = s2.pct; epn = " · " + s2.note; }
      ext.hidden = false; ext.textContent = ses + " " + money(q.ext) + " (" + (ep == null ? "" : signed(ep) + ", ") + "정규장 종가 대비" + epn + ") · " + kst(q.extAt * 1000, true) + " 한국시간"; ext.className = "rtext num " + (ep < 0 ? "down" : "up"); window.rtExtAt = q.extAt * 1000; }
    else { ext.hidden = true; window.rtExtAt = 0; }
    try { dispatchEvent(new Event("rt-ext")); } catch (e) {}   /* overnight.js 가 같은 시간대의 더 늦은 줄을 숨긴다 */
    text("rtState", (q.open ? "장중" : "정규장 마감" + (q.day ? " (" + q.day.slice(5).replace("-", "/") + " 종가)" : "")) + " · " + kst(R.at) + " 받음");
  }

  // 봉을 받지 못한 종목이면 저장 일봉(books — 분할 조정, 배당 미반영, 확정분). 한 번 실패한 뒤에는 다시 받는 동안에도 그대로 보여 깜빡이지 않게 한다. 봉이 오면 저절로 사라진다
  function savedNow() { return !R.rows.length && R.fail && R.fail === R.sym && typeof books !== "undefined" && books[R.sym] ? rtSaved(books[R.sym].rows, R.iv) : null; }
  function paintSaved(sv) {
    let el = $id("rtSaved"); cv.setAttribute("aria-label", sv ? "저장된 일봉 캔들 차트(실시간 아님)" : "실시간 봉 캔들 차트");
    if (!el) { if (!sv) return; el = document.createElement("div"); el.id = "rtSaved";   /* p 로 두면 ui.js 의 "자세히 ▾" 접기가 두 줄로 잘라 "까닭 보기"가 가려진다 */ el.setAttribute("role", "status"); el.style.cssText = "margin:0;padding:8px 10px;border-left:3px solid var(--ma5);background:var(--bg);border-radius:0 8px 8px 0;font-size:12.5px;line-height:1.5;color:var(--soft);overflow-wrap:anywhere"; el.appendChild(document.createElement("b")).style.cssText = "display:block;color:var(--ink);font-weight:600"; el.appendChild(document.createElement("span")).style.width = "100%"; cv.before(el); }
    el.hidden = !sv; if (!sv) return;
    const a = "실시간 아님 · 저장된 일봉 " + sv.name + " (" + sv.to.slice(2).replace(/-/g, "/") + " 종가까지)", b = R.busy ? "실시간 봉을 다시 받는 중입니다…" : (R.why || "실시간 봉을 받지 못했습니다.") + (/새로 고침|열면/.test(R.why) ? "" : " 새로 고침을 누르면 다시 받습니다.");
    if (el.firstChild.textContent !== a) el.firstChild.textContent = a; if (R.busy && el.lastChild.tpbF && el.lastChild.tpbF.open) return;   // 까닭을 펼쳐 읽는 중이면 다시 받는 동안에도 접지 않는다
    if (typeof tpbFold === "function") tpbFold(el.lastChild, R.busy ? b : R.why || b, R.busy ? "" : "새로 고침을 누르면 다시 받습니다"); else if (el.lastChild.textContent !== b) el.lastChild.textContent = b;   // 짧은 안내 + "까닭 보기"(topbar.js)
    dupSay();
  }
  // 같은 카드 맨 위 "야간" 줄(overnight.js #onLine)이 같은 실패 글을 보이면 저장 일봉 안내는 "위와 같은 까닭" 한 줄로(2026-12-27 13:50). 줄이지 않은 글은 "까닭 보기"에 그대로.
  //  tpbFold 는 글이 바뀔 때만 짧은 글을 쓰므로 원래 짧은 글을 f.rtOrig 에 두고 여기서 바꿔 끼운다. 야간 줄이 바뀌면 아래 지켜보기가 다시 부른다
  function dupSay() {
    const el = $id("rtSaved"), f = el && el.lastChild && el.lastChild.tpbF; if (!f || f.say.parentNode !== el.lastChild) return;
    if (f.rtKey !== f.key) { f.rtKey = f.key; f.rtOrig = f.say.textContent; }
    const on = $id("onLine"), os = on && !on.hidden && on.tpbF && on.tpbF.say.parentNode === on && !on.tpbF.say.closest("[hidden]") ? on.tpbF.say.textContent : "";
    const want = !el.hidden && rtDupWhy(os, f.rtOrig) ? RT_DUP_SAY : f.rtOrig; if (f.say.textContent !== want) f.say.textContent = want;
  }
  { const on = $id("onLine"); if (on && typeof MutationObserver === "function") new MutationObserver(() => { const el = $id("rtSaved"); if (el && !el.hidden) dupSay(); }).observe(on, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"] }); }
  function draw() {
    const dpr = window.devicePixelRatio || 1, w = Math.max(240, cv.clientWidth || 340), tz = window.tszK || 1, h = 300, g = cv.getContext("2d"), css = getComputedStyle(document.documentElement), col = k => css.getPropertyValue(k).trim() || "#888";
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.font = 11 * tz + "px system-ui, sans-serif"; g.textBaseline = "middle";
    // 받은 봉이 없고 받기가 실패했으면 저장 일봉을 대신 그린다(savedNow). al = 24시간 봉 또는 저장 일봉, day = 봉 하나가 하루(또는 한 주), ivv = 옆 파일에 알려 줄 봉 종류
    const sv = savedNow(), full = sv ? sv.all : R.rows, al = R.src === "al" || !!sv, day = !!sv || R.src === "al" && !!DAILY[R.iv], ivv = sv ? "1y" : R.iv; paintSaved(sv);
    const base = sv ? full.slice(-sv.n) : R.src === "al" ? R.rows : rtView(R.rows, RT_DAYS[R.iv]), q = R.q, ov = window.rtOvernight;
    // 확대·이동: R.zoom = 보여 줄 봉 수(0 이면 전부), R.pan = 오른쪽 끝에서 몇 봉 과거로 옮겼는지
    const zn = R.zoom && R.zoom < base.length ? R.zoom : base.length; R.pan = Math.max(0, Math.min(R.pan || 0, base.length - zn));
    const vEnd = base.length - R.pan, vStart = Math.max(0, vEnd - zn), rows = base.slice(vStart, vEnd); paintZoom(base.length, zn);
    // 지금 가격(실시간) 이름표: 24시간 봉은 15분 늦으므로, 정규장이면 Twelve Data 가격, 야간이면 참고 호가, 프리·애프터면 시간외 가격을 따로 그린다
    const livePx = al ? (q && q.open ? q.price : ov && ov.price > 0 && Date.now() - ov.at < 300000 ? ov.price : q && q.ext && Date.now() / 1000 - q.extAt < 1200 ? q.ext : sv && q ? q.price : null) : (q && q.ext ? q.ext : null);
    if (!rows.length) { g.fillStyle = col("--muted"); g.textAlign = "center";   // 긴 안내(connWhy·connNone)는 캔버스 폭에 맞춰 줄을 나눠 가운데에 쓴다(2026-12-19 14:10)
      const msg = R.stop || (R.busy ? "불러오는 중…" : "아직 받은 봉이 없습니다"), lines = [], maxW = Math.max(60, w - 24); let cur = "";
      String(msg).split(" ").forEach(word => { const t = cur ? cur + " " + word : word; if (cur && g.measureText(t).width > maxW) { lines.push(cur); cur = word; } else cur = t; }); if (cur) lines.push(cur);
      const lh = 18 * tz, y0 = h / 2 - (lines.length - 1) * lh / 2; lines.slice(0, 8).forEach((ln, i) => g.fillText(ln, w / 2, y0 + i * lh)); R.geom = null; return; }
    const padR = Math.round(58 * tz), padT = 12, volH = 40, axisH = Math.round(18 * tz), plotH = h - padT - volH - axisH - 8, plotW = w - padR, n = rows.length, bw = plotW / n;
    let lo = Math.min(...rows.map(r => r.l)), hi = Math.max(...rows.map(r => r.h));
    if (livePx) { lo = Math.min(lo, livePx); hi = Math.max(hi, livePx); }
    const pad = (hi - lo) * 0.06 || hi * 0.01; lo -= pad; hi += pad;
    const y = v => padT + (hi - v) / (hi - lo) * plotH, x = i => i * bw + bw / 2, up = col("--up"), down = col("--down"), line = col("--line"), muted = col("--muted");
    // 오른쪽 가격 표(마지막 봉 · 지금 가격)의 높이를 먼저 정한다: 둘이 겹치면 마지막 봉 표를 떼어 놓고, 표가 덮는 눈금 숫자는 쓰지 않는다
    const lastC = base[base.length - 1].c, inY = v => v > 0 && v > lo && v < hi, liveY = inY(livePx) ? Math.round(y(livePx)) + 0.5 : null, lastY = inY(lastC) ? (livePx && Math.abs(livePx - lastC) < 0.005) ? liveY : rtTagY(Math.round(y(lastC)) + 0.5, liveY, 18 * tz, padT - 8, padT + plotH + 8) : null, tagYs = [liveY, lastY].filter(v => v != null);
    // 가로 눈금
    g.strokeStyle = line; g.lineWidth = 1; g.fillStyle = muted; g.textAlign = "left";
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, yy = Math.round(y(v)) + 0.5; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(0, yy); g.lineTo(plotW, yy); g.stroke(); g.globalAlpha = 1; if (!tagYs.some(t => Math.abs(t - yy) < 14 * tz)) g.fillText(v >= 1000 ? v.toFixed(0) : v.toFixed(2), plotW + 6, yy); }
    // 24시간 봉일 때 정규장(뉴욕 09:30~16:00) 밖은 옅게 칠한다
    if (al && !day) { g.fillStyle = muted; g.globalAlpha = 0.08; rows.forEach((r, i) => { const hm = r.t.slice(11, 16); if (hm < "09:30" || hm >= "16:00") g.fillRect(i * bw, padT, bw + 0.5, plotH); }); g.globalAlpha = 1; }
    if (typeof stbBand === "function") { try { stbBand(g, { sym: R.sym, y, lo, hi, plotW, padT, plotH, livePx, lastPx: lastC, days: rows.map(r => r.t.slice(0, 10)), bw }); } catch (e) { g.globalAlpha = 1; /* 멈췄던 가격대 띠(stopband.js)가 실패해도 차트는 그린다 */ } }
    // 날짜가 바뀌는 곳
    g.textAlign = "left";
    if (!day && !(al && R.iv === "1mo")) rows.forEach((r, i) => { if (i && r.t.slice(0, 10) !== rows[i - 1].t.slice(0, 10)) { const xx = Math.round(i * bw) + 0.5; g.setLineDash([3, 4]); g.strokeStyle = muted; g.beginPath(); g.moveTo(xx, padT); g.lineTo(xx, padT + plotH + volH + 4); g.stroke(); g.setLineDash([]); } });
    // 거래량
    const maxV = Math.max(1, ...rows.map(r => r.v)), vTop = padT + plotH + 6;
    rows.forEach((r, i) => { const vh = r.v / maxV * volH; g.fillStyle = r.c >= r.o ? up : down; g.globalAlpha = 0.45; g.fillRect(x(i) - Math.max(0.5, bw * 0.35), vTop + volH - vh, Math.max(1, bw * 0.7), vh); }); g.globalAlpha = 1;
    // 캔들
    rows.forEach((r, i) => { const c = r.c >= r.o ? up : down, xx = x(i), bwid = Math.max(1, bw * 0.7); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1;
      g.beginPath(); g.moveTo(Math.round(xx) + 0.5, y(r.h)); g.lineTo(Math.round(xx) + 0.5, y(r.l)); g.stroke();
      const top = y(Math.max(r.o, r.c)), bot = y(Math.min(r.o, r.c)); g.fillRect(xx - bwid / 2, top, bwid, Math.max(1, bot - top)); });
    // 이동평균선(봉 20개)과 VWAP — 받은 봉 전체로 계산한 뒤 보이는 구간만 그린다
    const skip = full.length - base.length + vStart, ma = R.lines.ma ? rtSma(full, MA_N).slice(skip, skip + n) : null, vw = R.lines.vwap && !sv ? rtVwap(R.rows).slice(skip, skip + n) : null;
    const path = (vals, color, dash) => { g.save(); g.beginPath(); g.rect(0, padT - 2, plotW, plotH + 4); g.clip(); g.strokeStyle = color; g.lineWidth = 1.5; g.setLineDash(dash || []); g.beginPath(); let pen = false;
      vals.forEach((v, i) => { const brk = i && rows[i].t.slice(0, 10) !== rows[i - 1].t.slice(0, 10) && dash; if (v == null) { pen = false; return; } if (pen && !brk) g.lineTo(x(i), y(v)); else { g.moveTo(x(i), y(v)); pen = true; } });
      g.stroke(); g.restore(); };
    if (R.lines.ma5) path(rtSma(full, 5).slice(skip, skip + n), col("--ma5"));
    if (R.lines.ma10) path(rtSma(full, 10).slice(skip, skip + n), "#C9A2FF");
    if (ma) path(ma, col("--ma20"));
    if (typeof avlLine === "function") { try { avlLine(g, { sym: R.sym, days: rows.map(r => r.t.slice(0, 10)), mode: !sv && al && R.iv === "5y" ? "week" : day ? "day" : "intra", x, y, lo, hi, plotW, padT, plotH, livePx, lastPx: lastC }); } catch (e) { g.setLineDash([]); /* 그날부터 평균 가격 선(avgline.js)이 실패해도 차트는 그린다 */ } }
    // 기준 가격 대비 등락률(맨 위·맨 아래): 기준 = 정규장이 열려 있으면 전일 종가, 닫혀 있으면 마지막 정규장 종가
    const refPx = q ? (q.open ? q.prev : q.price) : 0;
    if (refPx > 0) { const pc = v => { const p = (v / refPx - 1) * 100; return (p < 0 ? "\u2212" : "+") + Math.abs(p).toFixed(2) + "%"; }; g.textAlign = "left"; g.fillStyle = hi >= refPx ? up : down; g.fillText(pc(hi), 4, padT + 7 * tz); g.fillStyle = lo >= refPx ? up : down; g.fillText(pc(lo), 4, padT + plotH - 7 * tz); }
    if (vw) path(vw, col("--vwap"), [6, 3]);   // VWAP 은 날마다 새로 시작하므로 날짜가 바뀌는 곳에서 선을 끊는다
    // 시각(한국시간)
    g.fillStyle = muted; g.textAlign = "center"; const marks = Math.min(tz > 1 && w < 420 ? 3 : 4, n), yy = h - axisH / 2;   // 큰 글자일 때 휴대폰에서는 시각이 서로 붙지 않게 3곳만
    for (let k = 0; k < marks; k++) { const i = Math.round((n - 1) * (k + 0.5) / marks), ms = rtEtMs(rows[i].t); if (day) g.fillText((sv ? sv.n <= 63 : R.iv === "3mo") ? rows[i].t.slice(5, 10).replace("-", "/") : rows[i].t.slice(2, 7).replace("-", "/"), x(i), yy); else if (isFinite(ms)) g.fillText(kst(ms, R.src === "al" ? R.iv !== "1min" : RT_DAYS[R.iv] > 1), x(i), yy); }
    // 가로선과 이름표: 전일 종가(회색 점선), 지금 가격, 시간외 가격
    const tag = (v, color, label, dash, ty) => { if (!(v > lo && v < hi)) return; const yv = Math.round(y(v)) + 0.5; g.setLineDash(dash || []); g.strokeStyle = color; g.beginPath(); g.moveTo(0, yv); g.lineTo(plotW, yv); g.stroke(); g.setLineDash([]);
      if (label) { const yt = ty == null ? yv : ty; g.fillStyle = color; g.fillRect(plotW + 2, yt - 9 * tz, padR - 4, 18 * tz); g.fillStyle = col("--bg"); g.textAlign = "left"; g.fillText(label, plotW + 6, yt); } };
    if (q && q.prev) tag(q.prev, muted, "", [2, 4]);
    const last = base[base.length - 1], lastTone = q && q.prev ? (last.c >= q.prev ? up : down) : (last.c >= last.o ? up : down);
    tag(last.c, lastTone, last.c >= 1000 ? last.c.toFixed(0) : last.c.toFixed(2), [1, 3], lastY);
    if (livePx) tag(livePx, col("--ma5"), livePx >= 1000 ? livePx.toFixed(0) : livePx.toFixed(2), [5, 4]);
    // 이름표 자리: 산 날 · 판 날 표시와 왼쪽 위 · 아래 % 글자를 먼저 자리로 잡아 두고, "내 가격선" → "평단" 이름표가 빈자리를 찾는다(rtPlace)
    const spots = refPx > 0 ? [{ x0: 0, y0: padT, x1: 60 * tz, y1: padT + 14 * tz }, { x0: 0, y0: padT + plotH - 14 * tz, x1: 60 * tz, y1: padT + plotH }] : [];
    if (typeof tmkSpots === "function") { try { spots.push(...tmkSpots(g, { sym: R.sym, iv: ivv, al, rows, x, y, lo, hi, plotW, padT, plotH })); } catch (e) { /* 표시 자리를 몰라도 이름표는 그린다 */ } }
    const put = (tx, ty, tw, th) => { const s = rtPlace(spots, tx, ty, tw, th, { left: 2, top: padT, bottom: padT + plotH }); spots.push({ x0: s.x, y0: s.y - th / 2, x1: s.x + tw, y1: s.y + th / 2 }); return s; };
    if (typeof plDraw === "function") { try { plDraw(g, { put, y, lo, hi, plotW, padT, plotH, sym: R.sym, livePx, lastPx: last.c }); } catch (e) { /* 내 가격선(pricelines.js)이 실패해도 차트는 그린다 */ } }
    if (typeof evtDraw === "function") { try { evtDraw(g, { sym: R.sym, iv: ivv, al, all: base, from: vStart, n, x, plotW, padT, plotH, bottom: vTop + volH }); } catch (e) { /* 실적·배당·분할 표시(evtmarks.js)가 실패해도 차트는 그린다 */ } }
    if (typeof tmkDraw === "function") { try { tmkDraw(g, { put, sym: R.sym, iv: ivv, al, rows, x, y, lo, hi, plotW, padT, plotH }); } catch (e) { /* 산 날·판 날 표시(mytrades.js)가 실패해도 차트는 그린다 */ } }
    if (typeof stbTag === "function") { try { stbTag(g, { put, plotW, padT, plotH }); } catch (e) { /* 띠 이름표가 실패해도 차트는 그린다 */ } }
    if (typeof avlTag === "function") { try { avlTag(g, { put, x, y, lo, hi, plotW, padT, plotH }); } catch (e) { /* 선 이름표가 실패해도 차트는 그린다 */ } }
    // 손가락으로 짚은 봉
    if (R.hover >= 0 && R.hover < n) { const xx = Math.round(x(R.hover)) + 0.5; g.strokeStyle = col("--soft"); g.globalAlpha = 0.7; g.beginPath(); g.moveTo(xx, padT); g.lineTo(xx, padT + plotH + volH + 6); g.stroke(); g.globalAlpha = 1; }
    R.geom = { bw, n, rows, ma, vw, total: base.length, sv: !!sv };
  }
  function readout() {
    const G = R.geom, el = $id("rtRead"); if (!el) return;
    if (!G || R.hover < 0 || R.hover >= G.n) { el.textContent = G && G.n ? "차트를 짚으면 그 봉의 시가·고가·저가·종가가 보입니다." : ""; return; }
    const r = G.rows[R.hover], ms = rtEtMs(r.t), f = v => v.toFixed(2), vol = r.v >= 1e6 ? (r.v / 1e6).toFixed(2) + "M" : r.v >= 1e3 ? (r.v / 1e3).toFixed(0) + "K" : String(r.v);
    const mv = G.ma && G.ma[R.hover], vv = G.vw && G.vw[R.hover];
    el.textContent = (G.sv ? r.t.slice(0, 10) + " (미국 날짜)" : R.src === "al" && DAILY[R.iv] ? r.t.slice(0, 10) + (R.iv === "5y" ? " 주" : "") + " (미국 날짜)" : isFinite(ms) ? kst(ms, true) + " 한국시간" : r.t) + " · 시 " + f(r.o) + " 고 " + f(r.h) + " 저 " + f(r.l) + " 종 " + f(r.c) + " · 거래량 " + vol
      + (mv != null ? " · 평균선 " + f(mv) : "") + (vv != null ? " · VWAP " + f(vv) : "") + (typeof avlRead === "function" ? avlRead(R.hover) : "") + (typeof evtRead === "function" ? evtRead(R.hover) : "") + (typeof tmkRead === "function" ? tmkRead(R.hover) : "");
  }
  // 마지막 거래일 요약(받은 봉으로 계산한 값만). 칸은 textContent 로 채운다
  function dayStats() {
    const el = $id("rtStats"); if (!el) return; el.textContent = "";
    sesLine();
    const s = LONG[R.iv] ? null : rtDayStats(R.rows), cap = $id("rtStatsCap"); if (!s) { el.hidden = true; if (cap) cap.hidden = true; return; }
    const f = v => v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : v.toFixed(2), vol = s.vol >= 1e6 ? (s.vol / 1e6).toFixed(2) + "M" : s.vol >= 1e3 ? (s.vol / 1e3).toFixed(0) + "K" : String(s.vol);
    const cell = (k, v, cls) => { const d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("b"); a.textContent = k; b.textContent = v; b.className = "num" + (cls ? " " + cls : ""); d.appendChild(a); d.appendChild(b); el.appendChild(d); };
    const vsOpen = (s.last / s.open - 1) * 100, range = (s.high / s.low - 1) * 100;
    cell("시가", f(s.open)); cell("고가", f(s.high)); cell("저가", f(s.low));
    cell("시가 대비", signed(vsOpen), vsOpen < 0 ? "down" : "up"); cell("고가·저가 폭", range.toFixed(2) + "%"); cell("거래량", vol);
    if (s.vwap != null) { const d = (s.last / s.vwap - 1) * 100; cell("VWAP", f(s.vwap)); cell("VWAP 대비", signed(d), d < 0 ? "down" : "up"); }
    el.hidden = false;
    if (cap) { cap.hidden = false; cap.textContent = s.day.slice(5).replace("-", "/") + " 정규장 요약 · " + (s.full ? "09:30 부터 받은 " : "받은 ") + ({ "1min": "1분", "5min": "5분", "15min": "15분" })[R.iv] + "봉 " + s.bars + "개로 계산 · 대비 값은 마지막 봉 종가 기준"
      + (s.full ? "" : " (장 시작부터의 봉이 다 오지 않아 시가·고가·저가·거래량은 일부만 반영, VWAP 은 계산하지 않음)"); }
  }
  // 지금 시간대(야간·프리·정규·애프터)의 고가·저가·거래량 한 줄 — 24시간 분봉일 때만
  function sesLine() {
    const el = $id("rtSess"); if (!el) return;
    const sv = savedNow(), M = typeof indexInfo !== "undefined" && indexInfo && indexInfo.tickers ? indexInfo.tickers.find(t => t.sym === R.sym) : null, sn = M && (sv || R.src === "al") ? rtSplitNote(sv ? sv.all.slice(-sv.n) : R.rows, M.splits, !sv && R.iv === "5y") : "", spl = sn ? sn + " · " : "";
    const s = R.src === "al" && !LONG[R.iv] ? rtSesStats(R.rows) : null; el.hidden = false;
    const sp = sv ? rtSpan(sv.all.slice(-sv.n)) : R.src === "al" && LONG[R.iv] ? rtSpan(R.rows) : null, y5 = !sv && R.iv === "5y";   // 긴 기간: 이 차트가 실제로 담은 날짜와 등락 (2026-12-24)
    if (sp) { const m = v => v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : v.toFixed(2), wk = y5 ? " 주" : "", d = t => (y5 || (sv ? sv.n > 63 : R.iv === "1y") ? t.slice(2) : t.slice(5)).replace(/-/g, "/") + wk;
      el.textContent = spl + "이 차트 " + d(sp.from) + " ~ " + d(sp.to) + " (미국 날짜) · " + (sp.pct == null ? "중간에 40% 넘게 벌어진 곳이 있어 등락은 셈하지 않음" : "첫 봉 시가 대비 " + signed(sp.pct)) + " · 최고 " + m(sp.high) + " (" + d(sp.highDay) + ") · 최저 " + m(sp.low) + " (" + d(sp.lowDay) + ") · " + (sv ? "저장 일봉" : "받은 봉") + " 기준, 배당 미반영"; return; }
    if (!s || !(s.high > 0)) { el.textContent = R.rows.length ? "시간대별 고가·저가는 24시간 1분·5분·15분 봉에서 보입니다." : "\u00a0"; return; }
    const f = v => v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 1 }) : v.toFixed(v < 10 ? 3 : 2), vol = s.vol >= 1e6 ? (s.vol / 1e6).toFixed(2) + "M" : s.vol >= 1e3 ? (s.vol / 1e3).toFixed(1) + "K" : String(s.vol), ms = rtEtMs(s.from);
    el.hidden = false; el.textContent = spl + s.name + " 고가 " + f(s.high) + " · 저가 " + f(s.low) + " · 거래량 " + vol + (isFinite(ms) ? " (" + kst(ms, false) + " 부터, 받은 봉 기준·15분 늦음)" : "");
  }
  function paintLines() {
    box.querySelectorAll("button[data-line]").forEach(b => b.setAttribute("aria-pressed", String(!!R.lines[b.dataset.line])));
    const lg = $id("rtLegend"); if (lg) lg.hidden = !(R.lines.ma || R.lines.vwap || R.lines.ma5 || R.lines.ma10);
  }
  const point = e => { const G = R.geom; if (!G) return; const b = cv.getBoundingClientRect(), i = Math.floor((e.clientX - b.left) / G.bw); R.hover = i >= 0 && i < G.n ? i : -1; draw(); readout(); };
  cv.addEventListener("pointerdown", point); cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons) point(e); });
  window.rtRedraw = () => { try { draw(); } catch (e) {} };   // 2026-12-20 02:32: 내 가격선(pricelines.js)을 바꾸면 차트를 다시 그린다

  function swap(sym) { R.sym = sym; R.rows = []; R.src = ""; R.q = null; R.hover = -1; R.zoom = 0; R.pan = 0; R.fail = ""; dayStats(); }   // 종목이 바뀌면 앞 종목 값을 비운다
  // 시세를 받는다. full: 봉도 다시 받는다(아니면 시세 한 줄만)
  async function load(full, byHand) {
    if (R.busy || typeof state === "undefined" || !state.sym) return;
    if (R.mode !== "all" && calls(0) >= RT_DAY_CAP && !byHand) { R.stop = "오늘 무료 한도에 가까워 자동 갱신을 멈췄습니다."; note(R.stop); if (R.sym !== state.sym) swap(state.sym); if (!R.rows.length && (R.fail !== R.sym || R.why !== R.stop)) { R.fail = R.sym; R.why = R.stop; paintHead(); draw(); readout(); dayStats(); } return; }
    const sym = state.sym, iv = R.iv, mode0 = R.mode; R.busy = true; R.tryAt = Date.now(); R.started = true; R.said = ""; if (R.sym !== sym) swap(sym); paintHead(); if (!R.rows.length) draw();
    const btn = $id("rtNow"); if (btn) btn.disabled = true;
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (!mcp) { R.stop = typeof connNone === "function" ? connNone("Twelve Data", "실시간 차트를 받습니다") : "이 화면에서는 커넥터를 쓸 수 없습니다. Claude 앱에서 이 화면을 열어 주세요."; note(R.stop); draw(); return; }
      const pay = r => { if (r && typeof r.payload === "string" && r.payload) return r.payload; if (r && Array.isArray(r.content)) { const t = r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n"); if (t) return t; } return r && r.payload !== undefined ? r.payload : r; };
      const all = R.mode === "all", capHit = calls(0) >= RT_DAY_CAP;
      // 24시간 방식에서는 정규장이 닫혀 있으면 Twelve Data 시세를 5분에 한 번만 받는다(하루 800번 한도를 아낀다). 봉은 Stock Relay 에서 받는다
      if (!all || (!(capHit && !byHand) && (byHand || !R.q || R.q.open || Date.now() - R.at >= 290000))) {
        let qr = null, qp = null, qe = null;
        try { qp = pay(await mcp.callTool(SERVER, "get_quote", { symbol: sym, prepost: true })); qr = rtParseQuote(qp); calls(1); } catch (e) { if (!all) throw e; qe = e; }
        if (state.sym !== sym) return;
        if (qr) { R.q = qr; R.at = Date.now(); R.stop = ""; }
        else if (!all) { note(typeof connBad === "function" ? connBad("Twelve Data", qp, { what: "지금 가격", again: "새로 고침을 누르면" }) : "시세를 받았지만 읽지 못했습니다. 진단: " + shape(qp)); return; }
      }
      let got24 = false;
      if (all) {
        let rows = [], why = "", short = "";
        try {
          const start = new Date(Date.now() - AL_BACK[iv] * 86400000).toISOString().slice(0, 19) + "Z";
          const url = "/v2/stocks/bars?symbols=" + encodeURIComponent(sym) + "&timeframe=" + AL_TF[iv] + "&feed=sip&limit=" + AL_N[iv] + "&sort=desc&start=" + start + "&adjustment=split";   // 모든 봉 길이를 분할 조정 값으로 받는다(2026-12-24 — 전에는 분봉·5일·1개월이 조정 전이라 분할 날 앞뒤가 끊겼다). 바꾸면 mytrades.js 의 adj 도 함께
          const ap = pay(await mcp.callTool(RELAY, "alpaca_probe", { symbol: url }));
          rows = rtParseAlpaca(ap, sym); short = "";
          // 1개월(1시간봉)은 한 번에 다 오지 않는다 → 이미 다 받아 둔 것이 있으면 새 봉만 잇고, 아니면 다음 쪽을 이어 받는다
          if (iv === "1mo" && rows.length) {
            let tok = rtNextToken(ap); const kept = tok && R.src === "al" && !R.short && Date.now() - R.moAt < 6 * 3600000 ? rtJoinBars(R.rows, rows, rtEtStr(Date.now() - AL_BACK[iv] * 86400000)) : null;
            if (kept) rows = kept;
            else {
              try {
                for (let p = 1; tok && p < AL_PAGES; p++) {
                  const more = pay(await mcp.callTool(RELAY, "alpaca_probe", { symbol: url + "&page_token=" + encodeURIComponent(tok) }));
                  if (state.sym !== sym || R.iv !== iv || R.mode !== "all") return;
                  const add = rtParseAlpaca(more, sym), nt = rtNextToken(more); if (!add.length || nt === tok) break;
                  rows = add.filter(r => r.t < rows[0].t).concat(rows); tok = nt;
                }
              } catch (e) { /* 뒤쪽을 못 받아도 받은 만큼 그린다 */ }
              if (tok) short = rows[0].t.slice(5, 10).replace("-", "/") + " 앞의 봉은 받지 못해 한 달이 다 차지 않았습니다. 새로 고침을 누르면 다시 받습니다."; else R.moAt = Date.now();
            }
          } if (!rows.length) why = typeof connBad === "function" ? connBad("Stock Relay", ap, { what: "24시간 봉", again: "새로 고침을 누르면" }) : "진단: " + shape(ap);
        } catch (e) { const c = e && e.code ? String(e.code) : ""; why = typeof connWhy === "function" && c ? connWhy("Stock Relay", e, { again: "새로 고침을 누르면" }) : c === "server_not_connected" ? "Stock Relay 커넥터가 연결돼 있지 않습니다." : /consent|denied|cancel|not_granted/.test(c) ? "Stock Relay 사용을 허용하지 않았습니다." : "(" + (c || "코드 없음") + (e && e.message ? ": " + String(e.message).slice(0, 80) : "") + ")"; }
        if (state.sym !== sym || R.iv !== iv || R.mode !== "all") return;
        if (rows.length) { const keep = R.src === "al" && R.hover >= 0; R.rows = rows; R.short = short; R.src = "al"; R.seriesAt = Date.now(); R.alFail = ""; if (!keep) R.hover = -1; got24 = true; }
        else { R.alFail = "24시간 봉을 받지 못해 정규장 봉으로 보여 줍니다. " + why; R.alWhy = why; }
      }
      if (!got24 && LONG[iv]) { if (!R.rows.length) note(R.alFail.replace("정규장 봉으로 보여 줍니다", "이 기간은 지금 그릴 수 없습니다")); }
      else if (!got24 && !(all && R.rows.length && R.src === "al") && (full || !R.rows.length || R.src !== "td")) {
        if (R.src !== "td") R.rows = [];
        const sp = pay(await mcp.callTool(SERVER, "get_time_series", { symbol: sym, interval: iv, outputsize: RT_SIZES[iv] })), rows = rtParseSeries(sp); calls(1);
        if (state.sym !== sym || R.iv !== iv) return;
        if (rows.length) { R.rows = rows; R.src = "td"; R.seriesAt = Date.now(); R.hover = -1; } else note(typeof connBad === "function" ? connBad("Twelve Data", sp, { what: "봉", again: "새로 고침을 누르면", tail: "시세 숫자만 보여 줍니다." }) : "봉을 받았지만 읽지 못했습니다. 시세 숫자만 보여 줍니다. 진단: " + shape(sp));
      }
      paintHead(); draw(); readout(); dayStats(); if (R.rows.length) note(R.mode === "all" ? (typeof tpbPut === "function" ? "" : R.alFail) || (R.src === "al" && R.short) || "" : "");
    } catch (e) { const msg = reason(e); if (e && (/consent|denied|cancel|not_granted|policy|not_connected|reauth/.test(String(e.code || "")) || (typeof connStop === "function" && connStop(e)))) R.stop = msg; note(msg); if (!R.rows.length) draw(); }
    finally { R.busy = false; if (btn) btn.disabled = false; paintHead();
      if (R.rows.length) R.fail = ""; else if (state.sym === sym && R.sym === sym) { R.fail = sym; R.why = R.said.replace(/^24시간 봉을 받지 못해 [^.]*\. /, ""); draw(); readout(); dayStats(); if (R.why && savedNow() && typeof tpbFold === "function") note(); }   // 봉이 하나도 없으면 저장 일봉으로 채운다. 까닭은 저장 일봉 안내에 있으므로 아래 출처 글에서는 되풀이하지 않는다
      if (state.sym === sym && (R.iv !== iv || R.mode !== mode0)) setTimeout(() => load(true, true), 0); }   // 받는 사이에 기간·방식 단추를 눌렀으면 그 누름이 버려지지 않게 곧바로 다시 받는다(2026-12-24)
  }
  function tick() {
    if (R.busy || document.hidden || typeof state === "undefined" || !state.sym) return;
    if (typeof currentTab !== "undefined" && currentTab !== "chart") return;
    if (state.sym !== R.sym) { R.stop = ""; load(true, false); return; }
    if (!R.started) { R.started = true; load(true, false); return; }
    if ((R.stop && R.mode !== "all") || !auto || !auto.checked) return;
    const open = R.q && R.q.open, gap = Date.now() - (R.tryAt || 0);
    if (R.mode === "all") { const lastMs = R.src === "al" && R.rows.length ? rtEtMs(R.rows[R.rows.length - 1].t) : 0, moving = !LONG[R.iv] && Date.now() - lastMs < 45 * 60000; if (gap >= (moving ? 60000 : 300000)) load(true, false); return; }
    if (open ? gap >= 60000 : gap >= 300000) load(open || Date.now() - R.seriesAt > 6 * 3600000, false);
  }
  box.addEventListener("click", e => {
    const b = e.target.closest("button[data-iv]");
    if (b && AL_TF[b.dataset.iv] && b.dataset.iv !== R.iv) { R.iv = b.dataset.iv; write(KEY_IV, R.iv); if (LONG[R.iv] && R.mode !== "all") { R.mode = "all"; write(KEY_MODE, R.mode); paintMode(); } R.src = ""; R.zoom = 0; R.pan = 0; R.rows = []; R.hover = -1; paintIv(); dayStats(); R.stop = ""; load(true, true); return; }
    const zb = e.target.closest("button[data-rz]");
    if (zb) { const G = R.geom, total = G ? G.total : 0, cur = R.zoom && R.zoom < total ? R.zoom : total, act = zb.dataset.rz;
      if (act === "in") R.zoom = Math.max(20, Math.round(cur / 2)); else if (act === "out") { R.zoom = cur * 2 >= total ? 0 : cur * 2; }
      else if (act === "older") R.pan = (R.pan || 0) + Math.max(1, Math.round(cur / 2)); else if (act === "newer") R.pan = Math.max(0, (R.pan || 0) - Math.max(1, Math.round(cur / 2))); else { R.zoom = 0; R.pan = 0; }
      R.hover = -1; draw(); readout(); return; }
    const md = e.target.closest("button[data-rtmode]");
    if (md && (md.dataset.rtmode === "all" || md.dataset.rtmode === "reg") && md.dataset.rtmode !== R.mode) { R.mode = md.dataset.rtmode; write(KEY_MODE, R.mode); if (R.mode === "reg" && LONG[R.iv]) { R.iv = "5min"; write(KEY_IV, R.iv); paintIv(); } R.rows = []; R.src = ""; R.alFail = ""; R.hover = -1; paintMode(); dayStats(); R.stop = ""; load(true, true); return; }
    const ln = e.target.closest("button[data-line]");
    if (ln && ln.dataset.line in R.lines) { R.lines[ln.dataset.line] = !R.lines[ln.dataset.line]; write(KEY_LINES, R.lines); paintLines(); draw(); readout(); return; }
    if (e.target.closest("#rtNow")) { R.stop = ""; R.started = true; load(true, true); }
  });
  function paintIv() { box.querySelectorAll("button[data-iv]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.iv === R.iv))); }
  // 확대·이동 버튼의 켜짐·꺼짐
  function paintZoom(total, shown) { const set = (k, off) => { const b = box.querySelector('button[data-rz="' + k + '"]'); if (b) b.disabled = off; };
    set("in", shown <= 20); set("out", shown >= total); set("older", (R.pan || 0) + shown >= total); set("newer", !(R.pan > 0)); set("home", shown >= total && !(R.pan > 0)); }
  function paintMode() { box.querySelectorAll("button[data-rtmode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.rtmode === R.mode))); }
  paintMode(); addEventListener("rt-overnight", () => { if (R.src === "al" || R.fail) draw(); }); document.addEventListener("books-ready", () => { if (savedNow()) { draw(); readout(); dayStats(); } });   // "빠진 거래일 이어 보기"가 일봉을 이으면 저장 차트도 그날까지
  paintIv(); paintLines(); note(); readout(); dayStats(); draw();
  setInterval(tick, 3000);
  document.addEventListener("visibilitychange", tick);
  addEventListener("resize", () => { if (typeof currentTab === "undefined" || currentTab === "chart") draw(); });
})();
