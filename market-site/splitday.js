// splitday.js — 주식 분할·병합 날의 등락률 바로잡기 (2026-12-24 개발 작업).
// 문제: 분할 첫날에는 커넥터가 주는 "전일 종가"가 분할 앞 값 그대로일 때가 있다. 확인한 사례(2026-12-23 병합): Alpaca 스냅샷 IRE 전일 0.505 → 당일 15.44(+2,957%로 보임, 실제 +1.9%),
// Twelve Data 도 FLD 는 전일 0.265 로 줌(XXII·IRE 는 고친 값을 줌). 그래서 등락이 SPD_NEAR% 이상일 때만 Stock Relay 로 최근 일봉을 원값·분할 조정 값 두 벌로 받아 비교한다(고정 규칙 3-5 의 방법).
// 쓰는 곳: watchnow.js(지금 가격) · watchlive.js(한 번에 받기) · intraday.js(실시간 차트 머리) · overnight.js(야간 줄) · live.js. 평소에는 커넥터를 더 부르지 않는다.
// 지난 값을 바로잡기만 한다. 예측·추천이 아니다. live.js 앞에서 불러온다. spdRows·spdFix·spdName 은 node 로 테스트할 수 있다.
const SPD_NEAR = 15, SPD_BIG = 40, SPD_KEEP = 10 * 60000;   // 15% 이상 움직이면 확인, 40% 이상인데 분할 기록이 없으면 "확인되지 않음", 같은 종목은 10분에 한 번만 다시 확인
const SPD_KEEP_BAD = 60000;   // 확인에 실패했으면 1분 뒤에는 다시 확인할 수 있게(2026-12-30 15:10 개발 작업, 후보 12)

// 커넥터 답 두 개(원값·조정 값 일봉) → { 티커: [{d, raw, adj}] } (오래된 날이 앞). 하나라도 읽지 못하면 null
function spdRows(rawPay, adjPay) {
  const js = v => { if (v && typeof v === "object") return v; try { return JSON.parse(String(v)); } catch (e) { return null; } };
  const bars = p => { const o = js(p); if (!o || o.ok === false || o.status !== 200) return null; const b = js(o.body); return b && b.bars && typeof b.bars === "object" ? b.bars : null; };
  const A = bars(rawPay), B = bars(adjPay), out = {}; if (!A || !B) return null;
  Object.keys(A).forEach(s => {
    const adj = {}; (B[s] || []).forEach(x => { adj[String(x.t).slice(0, 10)] = +x.c; });
    out[s] = (A[s] || []).map(x => ({ d: String(x.t).slice(0, 10), raw: +x.c, adj: adj[String(x.t).slice(0, 10)] })).filter(x => x.raw > 0 && x.adj > 0).sort((x, y) => (x.d < y.d ? -1 : 1));
  });
  return out;
}
// ref(받은 전일 종가)가 분할 앞 값이면 { ref: 조정한 값, k: 원값÷조정 값, d: 분할 첫날("" = 아직 그날 일봉 없음) }, 아니면 null. 최근 날부터 보고 처음 맞는 날로 정한다
function spdFix(rows, ref) {
  const R = rows || [], near = (a, b) => Math.abs(a / b - 1) <= 0.006; if (!(ref > 0)) return null;
  for (let i = R.length - 1; i >= 0; i--) {
    const x = R[i], k = x.raw / x.adj, cut = Math.abs(k - 1) > 0.02;
    if (near(ref, x.adj)) return null;                 // 이미 조정된 값이거나 분할이 없는 날
    if (!cut || !near(ref, x.raw)) continue;
    const next = R.slice(i + 1).find(y => Math.abs(y.raw / y.adj - 1) <= 0.02);
    return { ref: ref / k, k, d: next ? next.d : "" };
  }
  return null;
}
// 4 → "4대 1 분할", 1/30 → "30대 1 병합", 1.5 → "1.5대 1 분할"
function spdName(k) { const up = k >= 1, v = up ? k : 1 / k, r = Math.round(v); return (r > 1 && Math.abs(v / r - 1) < 0.02 ? r : Math.round(v * 100) / 100) + "대 1 " + (up ? "분할" : "병합"); }
// info = { rows, at, bad } 또는 undefined(아직 모름) → { pct, note, fix, wait }
function spdJudge(info, price, ref) {
  if (!(price > 0) || !(ref > 0)) return { pct: null, note: "", fix: null, wait: false };
  const pct = (price / ref - 1) * 100; if (Math.abs(pct) < SPD_NEAR) return { pct, note: "", fix: null, wait: false };
  if (!info) return { pct: null, note: "분할인지 확인하는 중", fix: null, wait: true };
  const f = spdFix(info.rows, ref); if (f) return { pct: (price / f.ref - 1) * 100, note: spdName(f.k) + " 반영", fix: f, wait: false };
  const why = info.bad && info.why ? String(info.why) : "";
  return { pct, note: Math.abs(pct) >= SPD_BIG ? "분할 때문인지 확인되지 않음" + (why ? "(" + spdWhyShort(why) + ")" : "") : "", fix: null, wait: false, why };
}
// 2026-12-30 15:10 개발 작업(후보 12 · 실패 안내 통일): 확인에 실패한 까닭. 화면의 다른 커넥터 안내(ui.js connWhy · connNone · connBad)와 같은 형식의 긴 글 →
// 칩·한 줄에 붙일 짧은 말. "Stock Relay 커넥터 · 연결 안 됨 — 고칠 일" → "확인 못 함: 연결 안 됨". 형식이 다르면 앞 24자. < > & 는 지운다
function spdWhyShort(why) {
  const t = String(why || "").replace(/[<>&]/g, "").replace(/\s+/g, " ").trim(); if (!t) return "";
  const m = /커넥터 · (.+?) — /.exec(t), st = (m ? m[1] : t).replace(/\(.*$/, "").trim();
  return "확인 못 함: " + (st.length > 24 ? st.slice(0, 24) + "…" : st);
}
// 실패 까닭 긴 글을 만든다. kind: "none"(커넥터 없음) · "shape"(받은 값을 못 읽음, raw = 받은 값) · "err"(오류, e = 오류). ui.js 가 없으면(node 테스트) 짧은 기본 글
function spdWhyText(kind, e, raw) {
  const S = "Stock Relay";
  if (kind === "empty") return S + " 커넥터 · 이 종목의 최근 일봉이 오지 않음 — 1분 뒤 다시 확인합니다.";
  if (kind === "none") return typeof connNone === "function" ? connNone(S, "분할 여부를 확인합니다") : S + " 커넥터 · Claude 앱 밖에서 열림 — Claude 앱에서 열면 확인합니다.";
  if (kind === "shape") return typeof connBad === "function" ? connBad(S, raw, { what: "분할 확인용 일봉" }) : S + " 커넥터 · 받은 값을 읽지 못함 — 잠시 뒤 다시 확인합니다.";
  return typeof connWhy === "function" ? connWhy(S, e, { again: "1분 뒤에" }) : S + " 커넥터 · 받지 못함(" + (e && e.code ? String(e.code) : "코드 없음") + ") — 잠시 뒤 다시 확인합니다.";
}
if (typeof module !== "undefined") module.exports = { spdRows, spdFix, spdName, spdJudge, spdWhyShort, spdWhyText, SPD_NEAR, SPD_BIG, SPD_KEEP_BAD };

if (typeof window !== "undefined") (function () {
  const K = {}, busy = {}; let queue = [], job = null, last = Promise.resolve();   // K[티커] = { rows, at, bad }
  const pay = r => (r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r);
  const iso = ms => new Date(ms).toISOString().slice(0, 19) + "Z";
  async function run() {
    const ss = queue; queue = []; job = null; let got = null, why = "";
    try {
      const mcp = window.claude && window.claude.use ? await window.claude.use("mcp") : null;
      if (mcp) {
        const now = Date.now(), base = "/v2/stocks/bars?symbols=" + ss.map(encodeURIComponent).join(",") + "&timeframe=1Day&start=" + iso(now - 12 * 86400000).slice(0, 10) + "&end=" + iso(now - 20 * 60000) + "&feed=sip&limit=1000&adjustment=";
        const two = await Promise.all(["raw", "split"].map(a => mcp.callTool("Stock Relay", "alpaca_probe", { symbol: base + a }))); got = spdRows(pay(two[0]), pay(two[1]));
        if (!got) why = spdWhyText("shape", null, pay(two[0]));
      } else why = spdWhyText("none");
    } catch (e) { got = null; why = spdWhyText("err", e); }
    ss.forEach(s => { delete busy[s]; K[s] = got && got[s] ? { rows: got[s], at: Date.now() } : { rows: (K[s] || {}).rows || [], at: Date.now(), bad: true, why: why || spdWhyText("empty") }; });
    try { dispatchEvent(new Event("spd-ready")); } catch (e) { /* 다음 그리기 때 반영 */ }
  }
  // 확인할 종목을 모아 한 번에 받는다. 받은 지 10분이 안 됐으면 다시 부르지 않는다
  window.spdAsk = function (list) {
    const need = (list || []).filter(s => /^[A-Z][A-Z0-9.\-]{0,9}$/.test(s) && !busy[s] && !(K[s] && Date.now() - K[s].at < (K[s].bad ? SPD_KEEP_BAD : SPD_KEEP)));
    need.forEach(s => { busy[s] = true; queue.push(s); });
    if (queue.length && !job) last = job = Promise.all([last, new Promise(ok => setTimeout(() => run().then(ok, ok), 60))]);
    return last;   // 이미 받는 중이면 그것이 끝날 때까지 기다린다
  };
  // 화면이 부르는 함수. 확인이 필요하면 스스로 받고, 끝나면 "spd-ready" 를 알린다
  // 마지막 확인이 실패했으면 그 까닭(connWhy 형식 긴 글), 아니면 "". 화면이 자세한 안내를 보여 줄 때 쓴다
  window.spdWhy = function (sym) { const k = K[sym]; return k && k.bad && k.why ? String(k.why) : ""; };
  window.spdView = function (sym, price, ref) {
    if (price > 0 && ref > 0 && Math.abs(price / ref - 1) * 100 >= SPD_NEAR) window.spdAsk([sym]);
    return spdJudge(K[sym], price, ref);
  };
})();
