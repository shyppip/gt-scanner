// hcalevt.js — 관심종목 탭 "내 보유 손익 달력" 안의 "큰 일정이 있던 날" (2026-12-25 개발 작업, 로드맵 J).
// 달력 칸에 ◆ 표(그날 가격에 처음 반영된 물가 · 고용 · 연준 발표와, 들고 있던 종목의 실적), 날짜를 누르면 그날 있던 일, 아래에 일정이 있던 날과 없던 날의 손익을 견준 묶음.
// 경제 발표 날 카드(hecon.js)는 "지금 보유를 그대로 들고 있었다면"이고, 여기는 달력에서 고른 보기(산 기록대로 · 지금 주식 수로)와 돈(달러 · 원화)을 그대로 따른다.
// 어느 날에 넣는지: 경제 발표 = 발표일(장이 쉬었으면 다음 거래일). 실적 = 장 마감 뒤 발표면 다음 거래일, 개장 전 · 장중 발표면 그날. 그날 앞(전날 종가)부터 들고 있던 종목의 실적만 넣는다.
// 견주는 값은 하루 %의 크기(부호 뺀 값)의 가운데 값. HCE_MIN 번 미만이면 "표본 부족"으로 두고 배수를 보이지 않는다(고정 규칙 7-5). 한 날에 일정이 둘이면 두 줄에 모두 들어가고, 맨 위 합에는 한 번만 들어간다.
// 자료: data/econ_days.json · data/earn_days.json(earnmove.js 의 emvDays). 달력을 펼쳤을 때 한 번 읽는다. 커넥터 · db 를 부르지 않고 저장하는 값도 없다. 글자는 textContent 로만.
// 지난 기록일 뿐 — 다음 발표의 방향 · 폭 예측, 점수, 매수 · 매도 판단을 만들지 않는다(고정 규칙 1-6).
// ecomove.js · earnmove.js 뒤, holdcal.js 바로 앞에 불러온다. hceMap · hceStats 는 node 로 테스트할 수 있다. days 는 holdcal.js 의 hcaLog · hcaNow · hcaWon 모양.
const HCE_MIN = 10, HCE_SHOW = 8, HCE_KINDS = [["cpi", "물가(CPI)"], ["pce", "물가(PCE)"], ["jobs", "고용"], ["fomc", "연준(FOMC)"], ["earn", "들고 있던 종목 실적"]];
// 거래일 → [{k, t, sym?, when?, et?(미국 동부 시각), d(발표일), moved(쉬는 날 발표라 다음 거래일로 옮김)}]. econ = econ_days 의 kinds, earn = earn_days 의 items(없으면 null)
function hceMap(days, econ, earn) {
  const out = new Map(), D = days.map(x => x.d), put = (d, e) => { if (!out.has(d)) out.set(d, []); out.get(d).push(e); }; if (!D.length) return out;
  const from = d => { let a = 0, z = D.length; while (a < z) { const m = (a + z) >> 1; if (D[m] < d) a = m + 1; else z = m; } return a; };   // d 이상인 첫 거래일 자리
  HCE_KINDS.forEach(([k, t]) => ((econ && econ[k] && econ[k].items) || []).forEach(e => { if (!e || !(e.d >= D[0]) || e.d > D[D.length - 1]) return; const i = from(e.d); put(D[i], { k, t: t + " 발표", d: e.d, et: e.time_et || econ[k].time_et || "", moved: D[i] !== e.d }); }));
  Object.keys(earn || {}).forEach(sym => ((earn[sym] && earn[sym].days) || []).forEach(e => {
    if (!e || typeof e.d !== "string") return; let i = from(e.d); if (e.when === "after" && D[i] === e.d) i++;
    // 첫 거래일 앞의 발표: 바로 앞 거래일 저녁 것인지 알 수 없으면 넣지 않는다
    if (i >= D.length || e.d < D[0] && !(days[i].p0 && days[i].p0 <= e.d)) return;
    const q = days[i].parts.find(x => x.sym === sym); if (q && q.prev > 0) put(D[i], { k: "earn", t: sym + " 실적", sym, when: e.when, d: e.d, moved: false });
  }));
  return out;
}
const hceMid = a => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : null; };
// 묶음 하나: {n, usd 합, up, down, mid(|하루 %| 가운데 값), list}
function hceSum(L) { return { n: L.length, usd: L.reduce((a, x) => a + x.usd, 0), up: L.filter(x => x.usd >= 0.005).length, down: L.filter(x => x.usd <= -0.005).length, mid: hceMid(L.map(x => Math.abs(x.pct))), list: L }; }
// on = 일정이 있던 날, off = 없던 날, kinds = 종류마다(없는 종류는 뺌). times = 그 종류의 mid ÷ off 의 mid(둘 다 HCE_MIN 번 이상일 때만)
function hceStats(days, map) {
  const L = days.filter(x => x.pct != null), on = hceSum(L.filter(x => map.has(x.d))), off = hceSum(L.filter(x => !map.has(x.d))), tm = s => (s.n >= HCE_MIN && off.n >= HCE_MIN && off.mid > 0 ? s.mid / off.mid : null);
  on.times = tm(on);
  return { on, off, kinds: HCE_KINDS.map(([k, t]) => { const s = hceSum(L.filter(x => (map.get(x.d) || []).some(e => e.k === k))); return Object.assign(s, { k, t, times: tm(s) }); }).filter(s => s.n) };
}
if (typeof module !== "undefined") module.exports = { HCE_MIN, HCE_KINDS, hceMap, hceStats, hceMid };

let hceKey = () => "", hceNow = () => null, hcePaint = () => {}, hceDay = () => {};
if (typeof document !== "undefined" && typeof window !== "undefined") (() => {
  const F = { on: false, econ: null, earn: null, wait: 0, bad: [] }; let pick = "", more = false;
  const st = document.createElement("style"), B = "#hcal ";
  st.textContent = B + ".cac q{position:absolute;top:5px;left:5px;width:6px;height:6px;background:var(--ma20);transform:rotate(45deg);quotes:none}" + B + ".cac q::before," + B + ".cac q::after{content:none}" + B + ".cal q{width:7px;height:7px;background:var(--ma20);transform:rotate(45deg);display:inline-block;margin:0 2px;quotes:none}" + B + ".cal q::before," + B + ".cal q::after{content:none}"
    + "#hceBox{display:flex;flex-direction:column;gap:8px}#hceBox .hct{display:grid;grid-template-columns:1fr 1fr;gap:6px}#hceBox .hct>div{border:1px solid var(--line);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--soft);min-width:0}#hceBox .hct strong{font-size:15px;overflow-wrap:anywhere}"
    + "#hceBox .hck>button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;width:100%;min-height:48px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px;text-align:left;align-items:center}#hceBox .hck small{font-size:12px;color:var(--soft);font-weight:400}#hceBox .hck>button>:nth-child(2n){text-align:right}"
    + "#hceBox .hcl{display:flex;flex-direction:column;padding:4px 0 8px 10px;border-bottom:1px solid var(--line)}#hceBox .hcl button{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;align-items:center;min-height:44px;font-size:13px;text-align:left;padding:2px 0}#hceBox .hcl button span:last-child{text-align:right}#hceBox .hcl small{color:var(--soft);font-size:12px;white-space:nowrap;display:block}#hceBox .hcl .wbtn{display:inline-block;align-self:flex-start;padding:4px 12px;min-height:40px}";
  document.head.appendChild(st);
  const el = (to, tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const box = document.createElement("div"); box.id = "hceBox";   // 다시 그려도 같은 칸을 쓴다("찾기"가 자리를 맞추는 동안 바뀌지 않게)
  const size = v => v.toFixed(v < 1 ? 2 : 1) + "%", tail = d => (+d.slice(5, 7)) + "/" + (+d.slice(8));
  function load(done) {
    F.on = true; F.wait = 2; F.bad = []; const end = () => { F.wait--; done(); };
    (async () => { const r = await fetch("data/econ_days.json"); if (!r.ok) throw new Error(String(r.status)); const j = await r.json(); if (!j || !j.kinds) throw new Error("모양"); F.econ = j.kinds; })().catch(() => { F.bad.push("경제 발표일"); }).then(end);
    (typeof window.emvDays === "function" ? window.emvDays() : Promise.reject(new Error("없음"))).then(j => { F.earn = j.items; }).catch(() => { F.bad.push("실적 발표일"); }).then(end);
  }
  // 다시 그릴지 정하는 값. 카드가 펼쳐져 있을 때만 읽기 시작한다
  hceKey = (open, done) => { if (open && !F.on) load(done); return [F.wait, F.bad.length, pick, more]; };
  // 그날그날의 일정. 아직 읽는 중이거나 둘 다 못 읽었으면 null
  hceNow = days => (F.econ || F.earn ? hceMap(days, F.econ, F.earn) : null);
  const WHEN = { after: "장 마감 뒤 발표", before: "개장 전 발표", during: "장중 발표" };
  // 누른 날짜 칸(o)에 그날 있던 일을 적는다. row 는 holdcal.js 의 한 줄 그리기
  hceDay = (o, map, d, row) => { (map && map.get(d) || []).forEach(e => row(e.t, e.k === "earn" ? tail(e.d) + " " + (WHEN[e.when] || "발표") : tail(e.d) + (e.moved ? "(휴장일)" : "") + (e.et ? " 미국 시각 " + e.et : ""))); };
  // U = {gain, pct, tone, md, mode}
  hcePaint = (out, days, map, U) => {
    if (!F.on) return; box.textContent = ""; out.appendChild(box); box.dataset.ready = F.wait ? "" : "1"; el(box, "h3", "", "큰 일정이 있던 날");
    if (!map) { el(box, "p", F.wait ? "" : "caw", F.wait ? "일정을 불러오는 중입니다." : "발표일 자료를 읽지 못했습니다. 화면을 다시 열면 다시 읽습니다."); return; }
    if (F.bad.length) el(box, "p", "caw", F.bad.join(" · ") + " 자료를 읽지 못해 빼고 셈했습니다.");
    const S = hceStats(days, map); if (!S.on.n) { el(box, "p", "", "셈한 기간에 물가 · 고용 · 연준 발표나 들고 있던 종목의 실적이 없었습니다."); return; }
    const g = el(box, "div", "hct"); [["일정이 있던 날", S.on], ["없던 날", S.off]].forEach(([t, s]) => { const c = el(g, "div"); el(c, "span", "", t + " " + s.n + "일"); el(c, "strong", "num " + U.tone(s.usd), s.n ? U.gain(s.usd) : "–"); if (s.n) { el(c, "span", "", "번 날 " + s.up + " · 잃은 날 " + s.down); el(c, "span", "", "하루 크기 " + size(s.mid)); } });
    const p = el(box, "p"); if (S.on.times == null) p.textContent = "하루 크기를 견주기에는 표본이 부족합니다(둘 다 " + HCE_MIN + "일 이상일 때 견줌)."; else { p.append("일정이 있던 날은 없던 날보다 하루에 "); el(p, "b", "num", S.on.times.toFixed(1) + "배"); p.append("로 움직였습니다(오르내림을 가리지 않은 크기의 가운데 값)."); }
    const q = el(box, "div", "hck"); S.kinds.forEach(s => {
      const on = pick === s.k, b = el(q, "button"); b.type = "button"; b.dataset.hce = s.k; b.setAttribute("aria-expanded", String(on));
      el(b, "span", "", s.t + " " + (on ? "▴" : "▾")); el(b, "span", "num " + U.tone(s.usd), U.gain(s.usd)); el(b, "small", "", s.n + "일 · 번 날 " + s.up + " · 잃은 날 " + s.down); el(b, "small", "", s.times == null ? "표본 부족" : "크기 " + size(s.mid) + " · 없던 날의 " + s.times.toFixed(1) + "배");
      if (!on) return; const l = el(q, "div", "hcl"), R = s.list.slice().reverse(); (more ? R : R.slice(0, HCE_SHOW)).forEach(x => {
        const r = el(l, "button"), E = map.get(x.d).filter(e => e.k === s.k), a = el(r, "span", "num", x.d.slice(2).replace(/-/g, "/")); r.type = "button"; r.dataset.hcd = x.d;
        if (s.k === "earn") E.forEach(e => el(a, "small", "", e.sym + " 몫 " + U.gain(x.parts.find(y => y.sym === e.sym).usd))); el(r, "span", "num " + U.tone(x.usd), U.gain(x.usd) + " (" + U.pct(x.pct) + ")"); r.setAttribute("aria-label", x.d + " 달력에서 보기, " + U.gain(x.usd));
      });
      if (R.length > HCE_SHOW) { const m = el(l, "button", "wbtn", more ? "최근 것만" : "모두 보기(" + R.length + "일)"); m.type = "button"; m.dataset.hcm = "1"; }
    });
    el(box, "p", "caf", "금액은 그 종목이나 발표의 몫이 아니라 그날 내 보유 전체의 손익입니다. 날짜를 누르면 위 달력에서 그날을 봅니다. 장 마감 뒤에 나온 실적은 다음 거래일에 넣었고, 발표 앞 종가부터 들고 있던 종목의 실적만 셉니다. 연준 결과는 오후에 나와 다음 날까지 이어지기도 합니다. 한 날에 일정이 둘이면 두 줄에 모두 들어갑니다. "
      + (U.mode === "log" ? "날마다 들고 있던 양이 달라 금액끼리 견주기보다 크기(%)를 보세요. " : "") + "같은 날 다른 소식도 섞여 있어 발표 때문에 움직였다는 뜻은 아닙니다. 발표일: 미국 노동통계국 · 경제분석국 · 연준 일정, 실적은 SEC 공시 시각(저장된 종목만).");
  };
  // 이 묶음의 단추. 눌렀으면 다시 그린 뒤 찾을 자리를 돌려준다(holdcal.js 가 부름): {find} 또는 {day}
  window.hceClick = b => { const D = b.dataset; if (D.hce) { pick = pick === D.hce ? "" : D.hce; more = false; return { find: '[data-hce="' + D.hce + '"]' }; } if (D.hcm) { more = !more; return { find: "[data-hcm]" }; } return D.hcd ? { day: D.hcd } : null; };
})();
