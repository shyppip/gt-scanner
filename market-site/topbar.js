// topbar.js — 휴대폰에서 맨 위 세 줄(장 시간표 · 데이터 상태 · 빠진 거래일 이어 보기)을 한 줄로 모으기 (2026-12-26 개발 작업, 로드맵 J).
// 세 줄이 화면 위쪽 220px 쯤을 차지해 어느 탭을 열어도 내용이 화면 가운데부터 시작했다. 한 줄에 "장 상태 · 시세가 언제까지인지"만 남기고, 누르면 세 줄이 그대로 펼쳐진다.
// 세 줄의 내용과 셈은 바꾸지 않는다(감추기만 함). 늦은 시세는 노란 글씨로, "이어 보기" 단추는 접힌 줄에도 그대로 남는다. 받지 못한 까닭 · 붙이지 않은 종목 알림도 접힌 줄 아래에 보인다.
// 폭 820px 미만에서만 쓴다. 처음에는 접힘, 사용자가 고른 것은 이 기기에 기억("top-fold" = "1" 접힘 | "0" 펼침). 이 파일을 빼면 예전 세 줄로 돌아간다. 커넥터는 부르지 않는다("이어 보기"는 dayfill.js 의 단추를 대신 누를 뿐).
// 한 번에 모두(2026-12-26 14:35 회차): 접힌 줄에도 "모두 받기"(#tpbAll) 단추를 둔다 = dayfill.js 의 "시장 탐색까지 모두"(#dyfAll)를 대신 누름. 받는 동안 몇 % 인지 보이고, 다 받으면 단추가 사라지며 시세 줄 끝에 "시장 탐색도 최신"이 붙는다. 데이터를 3~4MB 쓰므로 단추에 늘 적어 둔다.
// 짧은 실패 안내(2026-12-26 14:51 회차): 접힌 줄 아래의 노란 안내는 "무슨 일 · 할 일"만 짧게 적고, "까닭 보기"를 누르면 dayfill.js 가 쓴 글(응답 코드 · 진단 글자 · 종목마다의 까닭)이 줄이지 않은 채 나온다. 글이 바뀌면 다시 짧게 접힌다.
// 짧은 시세 글(2026-12-26 16:11 회차): 접힌 줄이 네 줄까지 길어지던 것을 줄였다. 글은 tpbDataShort · tpbWhenShort, 줄이지 않은 글은 단추의 aria-label 과 펼친 세 줄에 있다.
// status.js · mktclock.js 다음에 불러온다. dayfill.js 의 #dyfBar 는 나중에 생기므로 문서가 다 읽힌 뒤 지켜본다. tpbData · tpbOpenOf 는 node 로 테스트할 수 있다.
const TPB_KEY = "top-fold", TPB_WIDE = 820;
// 펼칠지: 이번에 찾아감(visit) > 사용자가 고른 것 > 처음 모습(접힘)
function tpbOpenOf(visit, saved) { return visit ? true : saved === "0"; }
// 시세 한 줄. rows = status.js 의 lagRows 결과 [{sym, last, lag}], filled = 이 화면에서 이어 붙인 종목 수 → {text, late}
//  market = 시장 탐색 요약도 최신 확정 거래일이면 true(이어 붙인 값이 있을 때만 적는다)
function tpbData(rows, filled, market) {
  const L = Array.isArray(rows) ? rows.filter(r => r && typeof r.last === "string") : []; if (!L.length) return { text: "", late: false };
  const md = d => d.slice(5).replace("-", "/"), late = L.filter(r => r.lag > 0), days = L.map(r => r.last).sort(), first = days[0], end = days[days.length - 1];
  const span = first === end ? md(end) + " 종가까지" : "종목마다 " + md(first) + " ~ " + md(end) + " 종가까지", tail = filled > 0 ? " · 이어 붙인 값 포함" + (market ? " · 시장 탐색도 최신" : "") : "";
  if (!late.length) return { text: "시세 최신 · " + span + tail, late: false };
  const n = Math.max.apply(null, late.map(r => r.lag));
  return { text: (late.length === L.length ? "시세 " : L.length + "종목 가운데 " + late.length + "종목 ") + (late.length > 1 && late.some(r => r.lag !== n) ? "최대 " : "") + n + "거래일 늦음 · " + span + tail, late: true };
}
// "모두 받기" 단추의 두 줄 글자. st = {more: 관심종목 일봉은 이미 이었으면 true, off: 누를 수 없는 때, busy: 시장 탐색을 받는 중, pct} → [윗줄, 아랫줄]
function tpbAllText(st) {
  if (st.busy) return st.pct >= 100 ? ["시장 폭", "잇는 중…"] : ["받는 중…", "시장 " + (st.pct > 0 ? Math.floor(st.pct) : 0) + "%"];
  if (st.off) return ["받는 중…", "일봉부터"];
  return [st.more ? "시장도 받기" : "모두 받기", "3~4MB"];
}
// 안내 한 토막을 짧게. 형식은 ui.js 의 connWhy · connNone · connBad · connRelayWhy("〈이름〉 커넥터 · 〈상태〉 — 〈할 일〉 진단: …")와 dayfill.js 의 종목 알림. 모르는 글은 짧으면 그대로, 길면 첫 문장
function tpbShort(t) {
  t = String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  const names = x => { const L = x.map(s => s.trim()).filter(Boolean); return L.length + "개: " + L.slice(0, 4).join(", ") + (L.length > 4 ? " 외 " + (L.length - 4) + "개" : ""); };
  let m = /^붙이지 않은 종목\([^)]*\): (.+)$/.exec(t); if (m) return "이어 붙이지 않은 종목 " + names(m[1].split(" / ").map(x => x.split(" — ")[0]));
  m = /^중간에 빈 거래일이 있어 그 앞까지만 붙임: (.+)$/.exec(t); if (m) return "일부 날만 이어 붙인 종목 " + names(m[1].split(","));
  m = /^(?:(.{1,40}?) )?커넥터 · (.+?) — /.exec(t);
  if (m) {
    const who = m[1] || "커넥터", st = m[2].replace(/\(.*$/, "").trim(), code = /^응답 코드 (\d+)/.exec(st);
    if (st === "Claude 앱 밖에서 열림") return "Claude 앱에서 열어야 받을 수 있습니다";
    if (st === "웹사이트판에서는 받지 않음") return "웹사이트판에서는 받지 않습니다 · Claude 앱에서 열어야 받을 수 있습니다";   // ui.js ⑦-4 (2026-12-27 11:10)
    if (st === "연결 안 됨" || st === "연결 만료") return who + " " + st + " · 설정에서 " + (st === "연결 만료" ? "다시 " : "") + "연결해 주세요";
    if (st === "허용 안 함") return who + " 허용 안 함 · 단추를 누르면 다시 묻습니다";
    if (st === "같은 이름의 커넥터가 여러 개") return who + " 가 여러 개 · 묻는 창에서 하나를 골라 주세요";
    if (st === "이 화면에서 쓸 수 없음") return who + " 를 이 화면에서 쓸 수 없습니다";
    if (st === "응답이 너무 커서 못 받음") return "응답이 너무 커서 받지 못했습니다";
    if ((code && code[1] === "429") || /"status":429\b/.test(t) || st === "너무 자주 불러 잠시 쉼") return "호출 한도에 걸렸습니다 · 1분쯤 뒤 다시 눌러 주세요";
    if (st === "인터넷 연결 끊김") return "인터넷 연결이 끊겼습니다 · 연결을 확인한 뒤 다시 눌러 주세요";   // ui.js ⑦-5 (2026-12-27 13:10)
    if (st === "시세 중계 서버에 닿지 못함") return "시세 중계 서버에 닿지 못했습니다 · 인터넷 연결을 확인한 뒤 다시 눌러 주세요";
    if (st === "잠시 응답 없음") return "잠시 응답이 없습니다 · 1분쯤 뒤 다시 눌러 주세요";
    return "받지 못했습니다" + (code ? "(응답 코드 " + code[1] + ")" : st === "받지 못함" ? "" : "(" + st.slice(0, 20) + ")") + " · 조금 뒤 다시 눌러 주세요";
  }
  if (/^Alpaca 응답 429/.test(t)) return "호출 한도에 걸렸습니다 · 1분쯤 뒤 다시 눌러 주세요";   // newsfeed.js
  if (t.length <= 50) return t;
  m = /^.{6,70}?[.](?= )/.exec(t); return m ? m[0] : t;
}
// 여러 토막 → {text: 짧은 글(같은 말은 한 번만), full: 줄이지 않은 글들, more: 줄인 것이 있으면 true}
function tpbBrief(parts) {
  const full = (Array.isArray(parts) ? parts : [parts]).map(x => String(x == null ? "" : x).trim()).filter((x, i, a) => x && a.indexOf(x) === i), s = full.map(tpbShort);
  return { text: s.filter((x, i) => s.indexOf(x) === i).join(" / "), full, more: s.some((x, i) => x !== full[i]) };
}
// 다른 칸에서도 같은 모양으로(2026-12-26 15:31 회차): host 안에 짧은 글 + "까닭 보기" 단추 + 줄이지 않은 글을 넣는다. parts = 글 하나 또는 토막 목록, act = 짧은 글에 할 일이 없을 때 붙일 말.
//  같은 글로 다시 부르면 펼침이 그대로 남고, 글이 바뀌면 다시 접힌다. 빈 글이면 host 를 감춘다. 쓰는 곳: xfresh.js(종가 받기 줄) · intraday.js(저장 일봉 안내)
function tpbWithAct(text, act) { return !act || !text || /눌러|누르면|열어야|설정에서|골라/.test(text) ? text : text.replace(/[.\s]+$/, "") + " · " + act; }
// redo(2026-12-26 16:32 회차) = 누르면 다시 받는 함수. 주면 "다시 받기" 단추가 붙는다(앱 밖 · 이 화면에서 못 씀 · 응답이 너무 큼처럼 다시 눌러도 같은 까닭이면 감춘다). 받는 동안 두 번 눌리지 않게 잠그고, 안내를 다시 쓰거나 10초가 지나면 푼다
function tpbCanRedo(text) { return !!text && !/앱에서 열어야|이 화면에서 쓸 수 없|너무 커서/.test(text); }
function tpbFold(host, parts, act, pre, redo) {
  let f = host.tpbF;
  if (!f) {
    if (!document.getElementById("tpbFoldCss")) { const c = document.createElement("style"); c.id = "tpbFoldCss"; c.textContent = ".tpbfold{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px}.tpbfold[hidden],.tpbfold [hidden]{display:none!important}#cmp24State.tpbfold,#wqState.tpbfold{flex:1 1 100%}.tpbfold>.tpbfs{flex:1 1 150px;min-width:0;overflow-wrap:anywhere}.tpbfold>button{flex:0 0 auto;font-family:inherit;background:none;border:0;cursor:pointer;min-height:40px;padding:4px 8px;font-size:12px;font-weight:600;color:var(--soft);text-decoration:underline;text-underline-offset:3px}.tpbfold>button:disabled{opacity:.6;cursor:default}.tpbfold>.tpbfl{flex:1 1 100%;color:var(--soft);font-size:12px;overflow-wrap:anywhere}.tpbfl>span{display:block;margin-bottom:6px}"; document.head.appendChild(c); }
    f = host.tpbF = { key: null, open: false, say: document.createElement("span"), btn: document.createElement("button"), redo: document.createElement("button"), full: document.createElement("span") };
    f.say.className = "tpbfs"; f.full.className = "tpbfl"; f.btn.type = "button"; f.say.setAttribute("role", "status"); host.classList.add("tpbfold"); host.replaceChildren(f.say, f.redo, f.btn, f.full);
    f.redo.type = "button"; f.redo.textContent = "다시 받기"; f.redo.hidden = true; f.redo.addEventListener("click", () => { if (!f.again) return; f.redo.disabled = true; f.redo.textContent = "받는 중…"; clearTimeout(f.tm); f.tm = setTimeout(f.free, 10000); f.again(); });
    f.free = () => { clearTimeout(f.tm); f.redo.disabled = false; f.redo.textContent = "다시 받기"; };
    f.show = () => { f.btn.textContent = f.open ? "까닭 접기" : "까닭 보기"; f.btn.setAttribute("aria-expanded", String(f.open)); f.full.hidden = !(f.more && f.open); };
    f.btn.addEventListener("click", () => { f.open = !f.open; f.show(); });
  }
  const b = tpbBrief(parts), key = b.full.join("\n") + "\u0000" + (act || "") + (pre || "");
  f.free(); f.again = typeof redo === "function" ? redo : null; f.redo.hidden = !(f.again && tpbCanRedo(b.text)); if (f.key === key) return;
  f.key = key; f.open = false; f.more = b.more; f.say.textContent = (b.text && pre || "") + tpbWithAct(b.text, act); f.btn.hidden = !b.more; host.hidden = !b.full.length;
  f.full.replaceChildren(...b.full.map(x => { const p = document.createElement("span"); p.textContent = x; return p; })); f.show();
}
// 평소에는 textContent 로 글을 쓰다가 실패했을 때만 접는 칸(2026-12-26 15:50 회차). 앞의 글이 접힌 모양을 지웠으면 새로 만든다. 쓰는 곳: live.js · watchlive.js · compare.js · newsfeed.js
function tpbPut(host, parts, act, pre, redo) {
  if (host.tpbF && host.tpbF.say.parentNode !== host) host.tpbF = null;
  tpbFold(host, parts, act, pre, redo); host.classList.add("tpbfold", "uierr");
}
// 통째로 다시 그리는 칸에 새 줄 하나로 붙인다. id 마다 펼침을 기억해, 같은 글이면 다시 그려도 펼친 채로 남는다. 쓰는 곳: breadth.js · secbreadth.js · calendar.js · krwview.js · lens.js
const tpbKept = {};
function tpbLine(id, parts, act, pre, redo) {
  const host = document.createElement("div"); host.className = "notice"; tpbFold(host, parts, act, pre, redo); host.classList.add("uierr");
  const f = host.tpbF, k = tpbKept[id]; if (k && k.key === f.key && k.open) { f.open = true; f.show(); }
  f.btn.dataset.tpb = id; f.btn.addEventListener("click", () => { tpbKept[id] = { key: f.key, open: f.open }; }); return host;
}
// 접힌 줄에 쓰는 짧은 시세 글(2026-12-26 16:11 회차). tpbData 와 같은 값 · 같은 뜻이고 말만 줄인다. 긴 글은 접힌 단추의 읽어 주는 이름(aria-label)에 그대로 둔다.
//  예: "5거래일 늦음 · 12/17 종가", "11종목 중 2종목 5거래일 늦음 · 12/17~12/24 종가", "시세 · 시장 최신 · 12/24 종가(이어 붙임)"
function tpbDataShort(rows, filled, market) {
  const L = Array.isArray(rows) ? rows.filter(r => r && typeof r.last === "string") : []; if (!L.length) return "";
  const md = d => d.slice(5).replace("-", "/"), late = L.filter(r => r.lag > 0), days = L.map(r => r.last).sort(), a = md(days[0]), z = md(days[days.length - 1]);
  const span = (a === z ? z : a + "~" + z) + " 종가" + (filled > 0 ? "(이어 붙임)" : ""), mk = filled > 0 && market;
  if (!late.length) return (mk ? "시세 · 시장 최신 · " : "시세 최신 · ") + span;
  const n = Math.max.apply(null, late.map(r => r.lag));
  return (late.length === L.length ? "" : L.length + "종목 중 " + late.length + "종목 ") + (late.some(r => r.lag !== n) ? "최대 " : "") + n + "거래일 늦음 · " + span + (mk ? " · 시장 최신" : "");
}
// 장 시각 글을 짧게: "정규장 12/28(월) 23:30 열림" → "12/28(월) 23:30 개장". 다른 모양이면 그대로
function tpbWhenShort(t) { const m = /^정규장 (.+) 열림$/.exec(String(t || "").trim()); return m ? m[1] + " 개장" : String(t || ""); }
if (typeof module !== "undefined") module.exports = { tpbData, tpbOpenOf, tpbAllText, tpbShort, tpbBrief, tpbWithAct, tpbCanRedo, tpbDataShort, tpbWhenShort };

if (typeof document !== "undefined") (function () {
  const $id = i => document.getElementById(i), first = $id("mkcBtn") || $id("dsBtn"); if (!first) return;
  const root = document.documentElement; let saved = null, visit = false;
  const read = () => { try { saved = localStorage.getItem(TPB_KEY); } catch (e) { saved = null; } };
  read();
  const css = document.createElement("style");
  css.textContent = "#tpbBar{display:none}@media (max-width:" + (TPB_WIDE - 0.02) + "px){"
    + "#tpbBar{display:flex;flex-wrap:wrap;align-items:center;gap:0 6px;margin-top:-6px;border:1px solid var(--line);border-radius:12px;padding:0 8px 0 0}"
    + "#tpbBtn{flex:1 1 125px;min-width:0;display:flex;align-items:center;gap:8px;min-height:48px;padding:6px 4px 6px 12px;font-size:13px;line-height:1.4;text-align:left}"
    + "#tpbBtn i{flex:0 0 auto;width:8px;height:8px;border-radius:50%;background:var(--muted)}#tpbBtn i.on{background:var(--up)}#tpbBtn i.side{background:var(--ma20)}"
    + "#tpbBtn>span{flex:1 1 auto;min-width:0}#tpbBtn span span{display:block;overflow-wrap:anywhere}#tpbBtn b{font-weight:600;margin-right:6px}#tpbBtn em{font-style:normal;color:var(--soft);display:inline-block}#tpbData{font-size:12px;color:var(--soft);word-break:keep-all}#tpbData.late{color:var(--ma5)}#tpbBtn small{flex:0 0 auto;font-size:12px;color:var(--soft);white-space:nowrap}"
    + "#tpbGet{flex:0 0 auto;min-height:40px;padding:6px 12px;border:1px solid var(--line);border-radius:10px;font-size:13px;font-weight:600}#tpbGet:disabled{opacity:.6}#tpbGet[hidden],#tpbAll[hidden],#tpbWarn[hidden]{display:none}"
    + "#tpbAll{flex:0 0 auto;min-height:40px;padding:3px 10px;border:1px solid var(--line);border-radius:10px;font-size:13px;font-weight:600;line-height:1.3;text-align:center}#tpbAll small{display:block;font-size:12px;font-weight:400;color:var(--soft)}#tpbAll:disabled{opacity:.75}#tpbGet:not([hidden])~#tpbAll,#tpbGet:has(~#tpbAll:not([hidden])){padding-left:8px;padding-right:8px}"
    + "#tpbWarn{flex:1 1 100%;margin:0;display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;padding:0 0 0 12px;font-size:12px;line-height:1.5;color:var(--ma5);overflow-wrap:anywhere}"
    + "#tpbWarn>span{flex:1 1 150px;min-width:0;padding:4px 0 8px}#tpbWhy{flex:0 0 auto;min-height:40px;margin-bottom:4px;padding:4px 8px;font-size:12px;font-weight:600;color:var(--soft);text-decoration:underline;text-underline-offset:3px}#tpbWhy[hidden],#tpbFull[hidden]{display:none}#tpbFull{flex:1 1 100%;padding:0 0 8px;color:var(--soft)}#tpbFull p{margin:0 0 6px;font-size:12px}"
    + "html.tpbshut #mkcBtn,html.tpbshut #mkcBox,html.tpbshut #dsBtn,html.tpbshut #dsPanel,html.tpbshut #dyfBar{display:none}}"
    + "@media (max-width:400px){html.tpbshut #tpbBtn{gap:5px;padding-left:8px;padding-right:2px}html.tpbshut #tpbBtn em{font-size:12px}#tpbBar{gap:0 4px;padding-right:4px}#tpbGet:not([hidden])~#tpbAll,#tpbGet:has(~#tpbAll:not([hidden])){padding-left:6px;padding-right:6px;font-size:12px}}";
  document.head.appendChild(css);
  const mk = (p, t, id) => { const e = document.createElement(t); if (id) e.id = id; if (p) p.appendChild(e); return e; };
  const bar = mk(null, "div", "tpbBar"), btn = mk(bar, "button", "tpbBtn"), dot = mk(btn, "i"), mid = mk(btn, "span"), l1 = mk(mid, "span"), head = mk(l1, "b"), when = mk(l1, "em"), data = mk(mid, "span", "tpbData"), arrow = mk(btn, "small"), get = mk(bar, "button", "tpbGet"), all = mk(bar, "button", "tpbAll"), all1 = mk(all, "span"), all2 = mk(all, "small"), warn = mk(bar, "div", "tpbWarn"), wsay = mk(warn, "span"), why = mk(warn, "button", "tpbWhy"), wfull = mk(warn, "div", "tpbFull");
  btn.type = get.type = all.type = why.type = "button"; why.setAttribute("aria-controls", "tpbFull"); let whyOn = false, whyKey = ""; all.hidden = true; dot.setAttribute("aria-hidden", "true"); get.hidden = warn.hidden = true; wsay.setAttribute("role", "status");
  first.parentNode.insertBefore(bar, first);
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
  function paint() {
    const open = tpbOpenOf(visit, saved), m = $id("mkcBtn"), dyf = $id("dyfBar"), db = $id("dyfBtn"), on = dyf && !dyf.hidden && db;
    root.classList.toggle("tpbshut", !open); btn.setAttribute("aria-expanded", String(open)); put(arrow, open ? "접기 ▴" : "▾");
    if (open || !m || m.hidden) { put(head, open ? "장 시간 · 데이터 상태" : "데이터 상태"); put(when, ""); dot.className = ""; }   // 펼치면 바로 아래에 같은 말이 있으므로 되풀이하지 않는다
    else { put(head, m.querySelector("b").textContent); put(when, tpbWhenShort(m.querySelector("em").textContent)); dot.className = m.querySelector("i").className; }
    let d = { text: "", late: false }, ds = "";
    if (!open && typeof order !== "undefined" && order.length) try { const R = [lagRows(order.map(s => ({ sym: s, last: lastOf(s) })), marketNow().target), typeof window.dyfBaseDay === "function" ? order.filter(s => window.dyfBaseDay(s)).length : 0, marketDone(on)]; d = tpbData(...R); ds = tpbDataShort(...R); } catch (e) { ds = ""; d = { text: "시세 기준일을 읽지 못했습니다 — 펼쳐서 확인", late: true }; }
    put(data, ds || d.text);
    const nm = open || !d.text ? "" : [head.textContent, m && !m.hidden ? m.querySelector("em").textContent : "", d.text].filter(Boolean).join(" · ") + " — 눌러서 펼치기"; if ((btn.getAttribute("aria-label") || "") !== nm) { if (nm) btn.setAttribute("aria-label", nm); else btn.removeAttribute("aria-label"); } data.className = d.late ? "late" : "";
    const g = !open && on && db.dataset.do === "get"; hide(get, !g); if (g) { put(get, db.textContent); if (get.disabled !== db.disabled) get.disabled = db.disabled; }
    const da = $id("dyfAll"), ga = !open && on && da && !da.hidden && !!window.xfrShare; hide(all, !ga);
    if (ga) {
      const ms = window.xfrShare.state(), t = tpbAllText({ more: db.dataset.do === "undo", off: da.disabled, busy: ms.busy, pct: ms.pct }); put(all1, t[0]); put(all2, t[1]); if (all.disabled !== da.disabled) all.disabled = da.disabled;
      const lb = t[0] + " " + t[1] + (da.disabled ? "" : " — 관심종목 일봉 · 시장 탐색 · 시장 폭 · 섹터 폭을 최신 종가로"); if (all.getAttribute("aria-label") !== lb) all.setAttribute("aria-label", lb);
    }
    const w = !open && on ? dyf.querySelector("small.bad") : null, t = w ? w.textContent.trim() : ""; hide(warn, !t); if (open) return; if (t !== whyKey) { whyKey = t; whyOn = false; }   // 펼친 동안에는 비운 것이 아니므로 기억을 그대로 둔다
    let parts = [t]; try { const j = JSON.parse(w.dataset.parts); if (Array.isArray(j) && j.join(" ") === t) parts = j; } catch (e) { /* 토막을 모르면 통째로 */ }
    const b = tpbBrief(t ? parts : []); put(wsay, b.text); hide(why, !b.more); put(why, whyOn ? "까닭 접기" : "까닭 보기"); if (why.getAttribute("aria-expanded") !== String(whyOn)) why.setAttribute("aria-expanded", String(whyOn));
    hide(wfull, !(b.more && whyOn)); if (wfull.dataset.key !== t) { wfull.dataset.key = t; wfull.replaceChildren(...b.full.map(x => { const p = document.createElement("p"); p.textContent = x; return p; })); }
  }
  // 시장 탐색 요약이 최신인지: dayfill.js 가 "모두" 단추를 감췄고(= 늦지 않고 받는 중도 아님) 날짜를 아는 때만
  function marketDone(on) { const a = $id("dyfAll"), M = window.xfrShare; return !!(on && a && a.hidden && M && M.asOf()); }
  const safe = () => { try { paint(); } catch (e) { root.classList.remove("tpbshut"); bar.hidden = true; bar.style.display = "none"; } };   // 예상 밖이면 예전 세 줄로
  btn.addEventListener("click", () => { const v = tpbOpenOf(visit, saved) ? "1" : "0"; visit = false; saved = v; try { localStorage.setItem(TPB_KEY, v); } catch (e) { /* 이번에만 */ } safe(); });
  get.addEventListener("click", () => { const b = $id("dyfBtn"); if (b) b.click(); });
  all.addEventListener("click", () => { const b = $id("dyfAll"); if (b && !b.disabled) b.click(); });
  why.addEventListener("click", () => { whyOn = !whyOn; safe(); });
  window.tpbReveal = () => { if (!tpbOpenOf(visit, saved)) { visit = true; safe(); } };   // quickfind.js 가 감춰진 세 줄로 갈 때 이번에만 펼친다(기억하지 않음)
  const seen = new Set(), mo = new MutationObserver(safe);
  const watch = () => { ["mkcBtn", "dsBtn", "dyfBar"].forEach(i => { const e = $id(i); if (e && !seen.has(i)) { seen.add(i); mo.observe(e, { childList: true, subtree: true, characterData: true, attributes: true }); } }); safe(); };
  document.addEventListener("books-ready", () => setTimeout(watch, 0)); document.addEventListener("DOMContentLoaded", watch); addEventListener("load", watch);
  addEventListener("storage", e => { if (e.key === TPB_KEY || e.key === null) { read(); visit = false; safe(); } });   // 다른 창에서 바꿨을 때. 백업에서 되살린 값은 화면을 다시 열면 보인다
  watch();
})();
