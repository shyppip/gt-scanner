/* ui.js — 화면 정리(2026-12-19, 사용자 요청 + Gemini 검토 반영). 대화의 Claude 가 만든 파일.
   하는 일(내용은 지우지 않고 배치·접기만 바꾼다):
   ① 실시간 차트: 기간 버튼은 한 줄(옆으로 밀기), 새로 고침·선·확대 버튼은 차트 아래 한 줄로 옮겨 차트가 위로 올라온다.
   ② 긴 설명·출처 문단은 처음 2줄만 보이고 "자세히"로 펼친다. 맨 아래 면책 문구와 경고(빨강) 문구는 접지 않는다.
   ③ 차트 탭 위에 붙는 바로가기 줄(요약·차트·뉴스·신호·확률·지표·낙폭·월별·나스닥)과 지금 보는 칸 표시.
   다른 파일의 함수·id 를 바꾸지 않는다. 이 파일을 빼면 예전 화면으로 돌아간다. */
/* ⑦ 커넥터 실패 안내를 한 형식으로(2026-12-19 07:31 개발 작업, 후보 12).
   모든 카드가 "〈커넥터 이름〉 커넥터 · 〈상태〉 — 〈할 일〉" 한 줄로 알린다. 다른 js 는 typeof connWhy === "function" 일 때만 이 함수를 쓰고, 없으면 각자 예전 문구로 돌아간다.
   (2026-12-27 13:10) "net"(웹사이트판 인터넷 끊김 · 중계 서버에 닿지 못함 — netcode.js 가 붙인 offline · network 코드)도 있다.
   connKind(code)  → "off"(연결 안 됨) | "pick"(같은 이름 여럿) | "expired"(연결 만료) | "denied"(허용 안 함) | "blocked"(이 화면에서 쓸 수 없음) | "busy"(잠시 응답 없음·한도) | "tool"(커넥터가 오류를 돌려줌) | "big"(응답이 너무 큼) | "other"
   connStop(code)  → 사용자가 무언가 하기 전에는 다시 불러도 소용없는 상태면 true(자동 갱신을 멈출 때 쓴다)
   connWhy(server, e, opt) → 안내 한 줄. e 는 커넥터가 던진 오류({code, message}) 또는 코드 글자. opt.again = "새로 고침을 누르면"처럼 다시 묻게 하는 방법, opt.tail = 뒤에 붙일 말.
   코드 뜻은 아티팩트 런타임 0.2.111 의 mcp 오류 코드 표를 따른다(모르는 코드는 "other" — 코드를 괄호에 그대로 보인다). 글자는 호출한 쪽이 textContent 로 넣는다. */
const CONN_KIND = {
  server_not_connected: "off", server_not_found: "off",
  selection_required: "pick",
  needs_reauth: "expired",
  not_in_manifest: "denied", approval_required: "denied", consent_required: "denied", not_granted: "denied", cancelled: "denied", consent_denied: "denied", user_denied: "denied",
  blocked_by_policy: "blocked", held_export: "blocked", capability_disabled: "blocked", capability_removed: "blocked",
  rate_limited: "busy", server_unavailable: "busy",
  tool_error: "tool", response_too_large: "big",
  /* ⑦-4 웹사이트판(standalone.js)이 던지는 코드(2026-12-27 11:10 개발 작업, 후보 12). Claude 앱 안에서는 나오지 않는 코드라 앱 화면은 그대로다.
     not_on_site = 그 커넥터 자료는 웹사이트판에서 받지 않음, unsupported_symbol = 웹사이트판이 받지 않는 종류(환율 봉 등) → "site"(다시 눌러도 같음 · 자동 다시 받기 멈춤).
     timeout = 시세 중계 서버가 20초 안에 답하지 않음 → "busy". relay_http_5xx · relay_http_429 · alpaca_429 · alpaca_5xx 는 connKind 가 따로 "busy" 로 본다. */
  not_on_site: "site", unsupported_symbol: "site", timeout: "busy",
  /* ⑦-5 웹사이트판의 연결 실패(2026-12-27 13:10 개발 작업, 후보 12). netcode.js 가 코드 없는 브라우저 연결 오류("Failed to fetch" 등)에 붙이는 이름표.
     offline = 인터넷 끊김(navigator.onLine false), network = 시세 중계 서버에 닿지 못함 → "net"(자동 다시 받기는 멈추지 않음 — 연결이 돌아오면 다음 차례에 받음). */
  network: "net", offline: "net"
};
function connCode(e) { return e == null ? "" : typeof e === "string" ? e : e.code ? String(e.code) : ""; }
function connKind(code) { const c = connCode(code), k = Object.prototype.hasOwnProperty.call(CONN_KIND, c) ? CONN_KIND[c] : null; return typeof k === "string" ? k : /^(?:relay_http|alpaca)_(?:429|5\d\d)$/.test(c) ? "busy" : "other"; }
function connStop(code) { const k = connKind(code); return k === "off" || k === "pick" || k === "expired" || k === "denied" || k === "blocked" || k === "site"; }
/* connCodeNet(e) → connCode 와 같되, 코드가 비었고 e 가 오류 객체면 netCodeOf(netcode.js)로 network · offline 을 찾아 준다. netcode.js 가 없으면 connCode 그대로. */
function connCodeNet(e) {
  const c = connCode(e); if (c || !e || typeof e !== "object" || typeof netCodeOf !== "function") return c;
  try { return netCodeOf(e, typeof navigator !== "undefined" ? navigator.onLine : undefined) || ""; } catch (x) { return ""; }
}
/* connMsgClean(m) → 안내에 붙일 원문 한 조각: 빈칸 하나로 · < > & 지움 · 25자 넘는 영숫자 덩어리는 "…(n자)" · 70자까지. */
function connMsgClean(m) { return String(m == null ? "" : m).replace(/\s+/g, " ").replace(/[<>&]/g, "").replace(/[A-Za-z0-9_\-]{25,}/g, t => "…(" + t.length + "자)").trim().slice(0, 70); }
function connWhy(server, e, opt) {
  // 2026-12-31 11:50 개발 작업: 코드 없이 온 브라우저 오류("Failed to fetch" 등)도 netcode.js 의 netCodeOf 로 network · offline 으로 읽어 같은 형식 안내를 보인다(모든 카드 공통).
  //   남는 원문은 < > & 를 지우고 25자 넘는 영숫자 덩어리(토큰 같은 것)는 "…(n자)"로 가린다 — odds.js odWhy 와 같은 규칙.
  const o = opt || {}, c = connCodeNet(e), k = connKind(c), name = String(server || "커넥터").slice(0, 40);
  const again = o.again ? String(o.again) : "다시 누르면";
  const msg = e && typeof e === "object" && e.message ? connMsgClean(e.message) : "";
  let state, fix;
  if (k === "off") { state = "연결 안 됨"; fix = "Claude 설정의 커넥터에서 " + name + " 를 연결해 주세요."; }
  else if (k === "pick") { state = "같은 이름의 커넥터가 여러 개"; fix = "Claude 가 띄우는 창에서 쓸 것 하나를 골라 주세요."; }
  else if (k === "expired") { state = "연결 만료"; fix = "Claude 설정의 커넥터에서 다시 연결해 주세요."; }
  else if (k === "denied") { state = "허용 안 함"; fix = again + " 다시 묻습니다. 묻는 창이 뜨지 않으면 이 화면의 권한 메뉴에서 켜 주세요."; }
  else if (k === "blocked") { state = "이 화면에서 쓸 수 없음"; fix = "이 계정이나 지금 보기에서는 이 커넥터 도구가 제공되지 않습니다."; }
  else if (k === "busy") { state = c === "rate_limited" || /_429$/.test(c) ? "너무 자주 불러 잠시 쉼" : "잠시 응답 없음"; fix = "1분쯤 뒤 다시 받습니다."; }
  else if (k === "tool") { state = "커넥터가 오류를 돌려줌" + (msg ? "(" + msg + ")" : ""); fix = "잠시 뒤 다시 받습니다."; }
  else if (k === "site") { state = "웹사이트판에서는 받지 않음"; fix = "Claude 앱(claude.ai 웹·휴대폰 앱)에서 이 화면을 열면 받습니다. 여기서는 다시 눌러도 같습니다" + (msg ? "(" + msg + ")" : "") + "."; }
  else if (k === "net") { state = c === "offline" ? "인터넷 연결 끊김" : "시세 중계 서버에 닿지 못함"; fix = (c === "offline" ? "휴대폰의 와이파이·데이터 연결을 확인해 주세요. " : "인터넷 연결을 확인해 주세요. ") + (o.again ? String(o.again) + " 다시 받습니다." : "잠시 뒤 다시 받습니다."); }
  else if (k === "big") { state = "응답이 너무 커서 못 받음"; fix = "다시 불러도 같으니 이 칸은 지금 볼 수 없습니다."; }
  else { state = "받지 못함(" + (c || "코드 없음") + (msg ? ": " + msg : "") + ")"; fix = "잠시 뒤 다시 받습니다."; }
  return name + " 커넥터 · " + state + " — " + fix + (o.tail ? " " + String(o.tail) : "");
}
/* ⑦-2 커넥터 자체가 없을 때(window.claude.use("mcp") 가 null — Claude 앱 밖·미리보기에서 연 경우) 안내도 같은 형식으로(2026-12-19 14:10 개발 작업).
   connNone(server, what) → "〈커넥터 이름〉 커넥터 · Claude 앱 밖에서 열림 — Claude 앱(claude.ai 웹·휴대폰 앱)에서 이 화면을 열면 〈what〉."
   what 은 "받습니다"·"계산합니다"처럼 끝나는 짧은 말. 글자에 < > & 가 없어 innerHTML 틀(odds.js)에 들어가도 안전하다. */
function connNone(server, what) {
  const name = server ? String(server).slice(0, 40) + " 커넥터" : "커넥터", w = String(what || "받습니다").replace(/[<>&]/g, "").replace(/[.\s]+$/, "").slice(0, 60);
  return name + " · Claude 앱 밖에서 열림 — Claude 앱(claude.ai 웹·휴대폰 앱)에서 이 화면을 열면 " + w + ".";
}
/* ⑦-3 커넥터가 답은 했는데 그 값을 읽지 못했을 때(모양이 예상과 다름) 안내도 같은 형식으로(2026-12-19 14:30 개발 작업, 14:10 회차 남은 일 ①).
   connShape(v) → 받은 값의 앞부분 한 줄 진단("글자 · {"code":…") — 줄바꿈·공백 정리, < > & 지움, 24자 넘게 이어진 영숫자 덩어리(키·토큰일 수 있음)는 "…(N자)"로 가림, 80자.
   connBad(server, raw, opt) → "〈커넥터 이름〉 커넥터 · 받은 값을 읽지 못함(〈opt.what〉) — 〈할 일〉 진단: 〈connShape〉"
   opt.what = "지금 가격"처럼 무엇을 받으려 했는지, opt.again = "새로 고침을 누르면"(없으면 "잠시 뒤 다시 받습니다."), opt.tail = 뒤에 붙일 말. 글자는 호출한 쪽이 textContent 로 넣는다. */
function connShape(v) {
  if (v === null || v === undefined) return "빈 응답";
  let t, kind;
  try { kind = v === null ? "null" : Array.isArray(v) ? "배열" : typeof v === "string" ? "글자" : typeof v === "object" ? "객체" : typeof v; t = typeof v === "string" ? v : v === undefined ? "" : JSON.stringify(v); }
  catch (e) { return "읽을 수 없는 값"; }
  t = String(t == null ? "" : t).replace(/\s+/g, " ").replace(/[<>&]/g, "").trim();
  if (!t) return kind === "글자" ? "빈 글자" : kind === "null" || kind === "undefined" ? "빈 응답" : kind;
  t = t.replace(/[A-Za-z0-9_\-]{25,}/g, m => "…(" + m.length + "자)");
  return kind + " · " + (t.length > 80 ? t.slice(0, 80) + "…" : t);
}
function connBad(server, raw, opt) {
  const o = opt || {}, name = server ? String(server).slice(0, 40) + " 커넥터" : "커넥터";
  const what = o.what ? "(" + String(o.what).replace(/[<>&()]/g, "").slice(0, 30) + ")" : "";
  const fix = o.again ? String(o.again) + " 다시 받습니다." : "잠시 뒤 다시 받습니다.";
  return name + " · 받은 값을 읽지 못함" + what + " — " + fix + (o.tail ? " " + String(o.tail) : "") + " 진단: " + connShape(raw);
}
/* ⑦-4 Stock Relay 처럼 {ok, status, body:"JSON 글자"} 로 감싸 돌려주는 커넥터의 값을 한 곳에서 풀고, 못 쓰는 경우를 종류별로 나눈다(2026-12-19 14:50 개발 작업, 14:30 회차 남은 일 ②).
   connRelay(r, key) → {ok:true, body} | {ok:false, why:"json"|"shape"|"refused"|"status", raw, status?, msg?}
     r = callTool 결과(payload·content) 또는 그 값. key 를 주면 body 에 그 이름의 칸이 있어야 "읽음"(예: "snapshots", "bars", "events").
     빈 결과({"snapshots":{}}·{"bars":{}}·{"events":[]})는 ok:true — "자료 없음"과 "읽지 못함"을 가르기 위함.
   connRelayWhy(server, g, opt) → 한 형식 안내 한 줄. json·shape 는 connBad, status 는 "응답 코드 N", refused 는 "서버가 거절함(…)". 진단 글자는 connShape 로 정리(키 덩어리 가림, < > & 지움). */
function connRelay(r, key) {
  const raw = r && typeof r.payload === "string" && r.payload ? r.payload : r && Array.isArray(r.content) ? (r.content.filter(c => c && typeof c.text === "string").map(c => c.text).join("\n") || r.payload) : r && r.payload !== undefined ? r.payload : r;
  let p = raw;
  if (typeof p === "string") { try { p = JSON.parse(p); } catch (e) { return { ok: false, why: "json", raw }; } }
  if (!p || typeof p !== "object" || Array.isArray(p)) return { ok: false, why: "shape", raw };
  if (p.ok === false) return { ok: false, why: "refused", raw, msg: String(p.error || "").replace(/\s+/g, " ").replace(/[<>&]/g, "").replace(/[A-Za-z0-9_\-]{25,}/g, m => "…(" + m.length + "자)").slice(0, 60) };
  let b = p;
  if (Object.prototype.hasOwnProperty.call(p, "body")) {
    if (p.status && p.status !== 200) return { ok: false, why: "status", raw, status: p.status };
    b = p.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { return { ok: false, why: "json", raw }; } }
  }
  if (key && !(b && typeof b === "object" && Object.prototype.hasOwnProperty.call(b, key))) return { ok: false, why: "shape", raw };
  return { ok: true, body: b };
}
function connRelayWhy(server, g, opt) {
  const o = opt || {}, name = server ? String(server).slice(0, 40) + " 커넥터" : "커넥터", raw = g && g.raw;
  const fix = o.again ? String(o.again) + " 다시 받습니다." : "잠시 뒤 다시 받습니다.", tail = o.tail ? " " + String(o.tail) : "";
  const what = o.what ? "(" + String(o.what).replace(/[<>&()]/g, "").slice(0, 30) + ")" : "";
  if (g && g.why === "status") return name + " · 응답 코드 " + (parseInt(g.status, 10) || "?") + what + " — " + fix + tail + " 진단: " + connShape(raw);
  if (g && g.why === "refused") { const w = [o.what ? String(o.what).replace(/[<>&()]/g, "").slice(0, 30) : "", g.msg || ""].filter(Boolean).join(" · "); return name + " · 서버가 거절함" + (w ? "(" + w + ")" : "") + " — " + fix + tail; }
  return connBad(server, raw, o);
}
/* ── ⑦ 끝 ── */
/* ⑩ 불러오는 중 표시를 한 형식으로(2026-12-19 17:52 개발 작업, 17:31 회차 남은 일 ①·후보 12).
   파일마다 "불러오는 중…"·"읽는 중…"·"받는 중…"·"계산 중…"·"찾는 중…"·"연결 중…"이 다른 모양(회색·노란색·그냥 글자)으로 보였다.
   다른 js 의 글자는 바꾸지 않고, 그 글자를 가진 칸에 class "uiload" 를 붙여 ① 앞에 같은 파란 점(깜빡임 — 움직임 줄이기 설정이면 멈춤)을 그리고
   ② 같은 글자로 20초 넘게 머물면(버튼 제외) 뒤에 노란 글자 "· N초째 — 연결이 느리거나 멈췄을 수 있어요…"를 CSS 로 붙인다(글자 내용·textContent 는 그대로).
   uiLoadMatch(text) → 불러오는 중 글자인지(true/false). 120자 넘는 문단·"받는 중일 수 있습니다"·"불러오는 중이거나" 같은 설명 글은 아님.
   uiLoadSlow(sinceMs, now) → 20초 미만이면 0, 넘으면 10초 단위로 내린 초(20·30·…·최대 990). 글자가 바뀌면(진행 중 표시) 다시 0초부터 센다. */
const UI_LOAD_RE = /(불러오는|읽는|받는|계산하는|계산|찾는|연결) 중(?=…|\.|입니다|$|[\s(·:,])/;
function uiLoadMatch(text) {
  const t = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  return !!t && t.length <= 120 && UI_LOAD_RE.test(t);
}
/* ⑩-2 기다리는 중 표시(2026-12-19 20:10 개발 작업, 18:31 회차 남은 일 ①).
   렌즈 탭 "재무 자료"·"옵션 자료" 칸은 앞 단계(일봉 받기)가 끝날 때까지 "대기 중"으로 보였는데, 불러오는 중 표시가 아니라 그냥 글자였다(멈춰 있어도 알 수 없음).
   uiLoadKind(text) → "load"(불러오는 중 — 위 uiLoadMatch) | "wait"(차례를 기다리는 중: 짧은 칸의 "대기 중"·"기다리는 중"·"순서 기다리는 중" 등) | ""(아님).
   "wait" 는 속이 빈 파란 고리(깜빡이지 않음)로 그리고, 20초 넘게 그대로면 "· N초째 대기 — 앞 단계가 끝나지 않았을 수 있어요…"를 붙인다.
   일부러 넣지 않은 것: "큰 변동이라 확인 중"(시장 탐색·섹터 — 자료 점검 상태이지 화면이 불러오는 것이 아님), "시세 준비 중"(관심종목 — 자동 업데이트가 채울 때까지의 상태),
   "좋아지는 중·나빠지는 중"(추세 설명), "계속 시도 중"(관심종목 저장소 — 그 줄이 이미 노란 경고라 겹침). */
const UI_WAIT_RE = /^(?:[^\s]{0,12}\s)?(대기|기다리는|순서 기다리는) 중(…|\.{3}|\.)?$/;
function uiLoadKind(text) {
  if (uiLoadMatch(text)) return "load";
  const t = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  return t && t.length <= 24 && UI_WAIT_RE.test(t) ? "wait" : "";
}
function uiLoadSlow(sinceMs, now) {
  const s = (Number(now) - Number(sinceMs)) / 1000;
  if (!isFinite(s) || s < 20) return 0;
  return Math.min(990, Math.floor(s / 10) * 10);
}
/* ⑧-3 판정(전역, node 로 시험): 2단 배치(on)이고 바로가기 줄(또는 그 자리 빈 칸)의 윗변이 화면 위로 지나갔으면(top < 0) 화면 맨 위에 고정. */
function uiJumpFixWant(top, on) { return !!on && typeof top === "number" && isFinite(top) && top < 0; }
/* ③-2 바로가기 다시 맞추기 판정(전역, node 로 시험, 2026-12-19 23:10 개발 작업): 누른 뒤 위 칸(실시간 차트·뉴스·분석 카드)이 늦게 그려져 높이가 바뀌면
   처음 정한 위치가 어긋난다. 스크롤이 멈출 때마다 이 함수로 판정한다. off = 목표 칸 윗변 − (바로가기 줄 높이 + 6px), y = 지금 scrollY, maxY = 내릴 수 있는 끝,
   moved = 직전 확인 뒤 스크롤이 움직였는지. → {act:"wait"}(아직 움직이는 중) | {act:"ok"}(±2px 안이거나 페이지 끝이라 더 못 감) | {act:"fix", to}(to 로 다시 맞춤). */
function uiJumpAim(off, y, maxY, moved) {
  if (moved) return { act: "wait" };
  if (typeof off !== "number" || !isFinite(off) || Math.abs(off) <= 2) return { act: "ok" };
  const to = Math.max(0, Math.min(Number(maxY) || 0, y + off));
  return Math.abs(to - y) <= 1 ? { act: "ok" } : { act: "fix", to: Math.round(to) };
}
/* ③-3 바로가기 줄에서 "지금 보는 칸" 고르기(전역, node 로 시험, 2026-12-22 개발 작업). list = 화면에 보이는 칸 [{name, top}](top = 화면 위쪽에서 잰 윗변),
   line = 기준 높이(바로가기 줄 아래 조금 밑), atEnd = 페이지 끝까지 내렸는지. 윗변이 기준선을 지나간 칸 중 가장 아래 칸, 아직 없으면 "" . 페이지 끝이면 마지막 칸(짧아서 위까지 못 올라오는 칸). */
function uiJumpCur(list, line, atEnd) {
  const ok = (Array.isArray(list) ? list : []).filter(x => x && typeof x.top === "number" && isFinite(x.top)).sort((a, b) => a.top - b.top);
  if (!ok.length) return "";
  const past = ok.filter(x => x.top <= line);
  if (atEnd && past.length) return ok[ok.length - 1].name;
  return past.length ? past[past.length - 1].name : "";
}
/* ⑪ 옆으로 밀리는 버튼 줄의 가장자리 흐림(2026-12-28 20:31 개발 작업, 후보 9 화면·모바일 사용성).
   휴대폰(390px)에서 차트 탭 봉 간격 줄(5분 · 15분 · 5일 · 1개월 · 3개월 · 1년 · 5년)과 차트 아래 줄(확대 · 처음으로 · 평균선 · VWAP), 맨 위 종목 줄은
   스크롤 막대를 숨겨 두어 오른쪽에 버튼이 더 있는지 알기 어려웠다. 더 밀 수 있는 쪽 가장자리 24px 를 흐리게 해서 "더 있음"을 보여 준다.
   판정(전역, node 로 시험): left = scrollLeft, client = 보이는 폭, total = 전체 폭. 4px 넘게 남은 쪽만 true. */
function uiEdgeSides(left, client, total) {
  const L = Number(left), C = Number(client), T = Number(total);
  if (![L, C, T].every(isFinite) || C <= 0 || T <= C + 4) return { l: false, r: false };
  return { l: L > 4, r: L + C < T - 4 };
}
/* ⑫ 화면 맨 아래 안내 글이 떠 있는 버튼에 가리지 않게(2026-12-29 00:10 개발 작업, 후보 9 화면·모바일 사용성).
   390px 휴대폰에서 끝까지 내려도 "본 데이터는 실시간이 아닐 수 있으며 …" 안내 줄이 오른쪽 아래 "찾기"·"▲ 탭 목록"(과 차트 탭 왼쪽 "AVGO ▾")
   버튼 밑에 깔려 읽히지 않았다(8개 탭 모두, 버튼 윗변 784px · 안내 줄 아랫변 812px). 버튼이 보일 때 그 높이만큼 body 아래에 빈칸을 둔다.
   판정(전역, node 로 시험): tops = 보이는 떠 있는 버튼들의 윗변(px) 목록, vh = 화면 높이, cur = 지금 빈칸.
   빈칸 = 화면 아래 ~ 가장 높은 버튼 윗변 + 12px(최대 화면의 40%). 줄이지는 않는다(끝에서 버튼이 숨었다 나와도 화면이 튀지 않게). 버튼이 없으면 cur 그대로. */
const UI_FOOTPAD_GAP = 12;
function uiFootPad(tops, vh, cur) {
  const c = Math.max(0, Number(cur) || 0), V = Number(vh);
  const ts = (Array.isArray(tops) ? tops : []).map(Number).filter(v => isFinite(v) && v > V * 0.5 && v < V);
  if (!isFinite(V) || V <= 0 || !ts.length) return c;
  const want = Math.min(Math.ceil(V - Math.min(...ts) + UI_FOOTPAD_GAP), Math.round(V * 0.4));
  return Math.max(c, want);
}
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const css = document.createElement("style");
  css.textContent = [
    /* ① 차트 버튼 줄 */
    ".rtbar.uirow{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:2px}",
    ".rtbar.uirow::-webkit-scrollbar{display:none}",
    ".rtbar.uirow>*{flex:0 0 auto}",
    ".rtbar.uirow .tog{min-height:36px}",
    /* ⑪ 가장자리 흐림(맨 위 ⑪ 설명). 글자 · 버튼만 흐려지고 누르는 자리는 그대로. */
    ".uiefR{-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent)}",
    ".uiefL{-webkit-mask-image:linear-gradient(to right,transparent,#000 24px);mask-image:linear-gradient(to right,transparent,#000 24px)}",
    ".uiefL.uiefR{-webkit-mask-image:linear-gradient(to right,transparent,#000 24px,#000 calc(100% - 24px),transparent);mask-image:linear-gradient(to right,transparent,#000 24px,#000 calc(100% - 24px),transparent)}",
    /* ⑫ 바로가기 줄(#uiJump · #cmpJump · #watchJump)의 "더 있음" 표시(2026-12-28 20:50 개발 작업). 화면 위에 붙는(sticky) 줄이라 ⑪ 의 mask 를 쓰면
       뒤 글이 비쳐 보이므로, 줄 안 양 끝에 붙는(sticky) 덮개(::before · ::after, 줄 바탕색 → 투명)를 둔다. 폭 24px · 앞뒤 margin -30px(gap 6px 포함)이라
       줄 길이 · 버튼 자리는 그대로. 누르기는 덮개를 지나 버튼으로 간다(pointer-events:none). 보이기는 class uifdL · uifdR(판정은 uiEdgeSides). */
    "#uiJump::before,#cmpJump::before,#watchJump::before,#uiJump::after,#cmpJump::after,#watchJump::after{content:'';flex:0 0 24px;align-self:stretch;position:sticky;z-index:1;pointer-events:none;opacity:0;transition:opacity .15s}",
    "#uiJump::before,#cmpJump::before,#watchJump::before{left:0;margin-right:-30px;background:linear-gradient(to right,var(--bg) 20%,transparent)}",
    "#uiJump::after,#cmpJump::after,#watchJump::after{right:0;margin-left:-30px;background:linear-gradient(to left,var(--bg) 20%,transparent)}",
    "#uiJump.uifdL::before,#cmpJump.uifdL::before,#watchJump.uifdL::before,#uiJump.uifdR::after,#cmpJump.uifdR::after,#watchJump.uifdR::after{opacity:1}",
    ".uisep{width:1px;align-self:stretch;background:var(--line);margin:4px 2px}",
    "#rtBox #rtCv{height:330px}",
    /* ② 접는 문단 */
    ".uifold{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}",
    ".uifold.uiopen{display:block;-webkit-line-clamp:unset}",
    ".uimore{align-self:flex-start;justify-self:start;margin:0 auto 0 0;text-align:left;background:none;border:0;padding:6px 0;min-height:32px;font-size:12px;color:var(--soft);cursor:pointer;text-decoration:underline;text-underline-offset:3px}",
    /* ③ 바로가기 줄 */
    "#uiJump{position:sticky;top:0;z-index:30;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:8px 0;margin:0 0 4px;background:var(--bg)}",
    "#uiJump::-webkit-scrollbar{display:none}",
    "#uiJump button{flex:0 0 auto;min-height:34px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--ink);font-size:13px;cursor:pointer}",
    "#uiJump button:active{background:var(--line)}",
    "#uiJump button{padding-left:11px;padding-right:11px}",
    "#uiJump button[aria-current]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}",
    /* ⑤ 관심종목 카드 촘촘하게(2026-12-19): 여백을 줄이고 분류는 자리가 되면 같은 줄에 */
    "#view-watch .wrow{padding:9px 14px;gap:5px 12px}",
    "#view-watch .wmeta{padding-top:6px;gap:1px 12px}",
    "#view-watch .wmeta .wsec{flex-basis:auto;min-width:0}",
    /* ⑤-2 (2026-12-28 19:55 개발 작업, 후보 9) 분류 · 종류 · 총보수 글이 한 줄에 안 들어가면 "…"로 잘려 휴대폰에서 끝을 볼 수 없었다(390px: "Internet Services & Infrastruc…", "더 크게"에서 ETF 종류 글도). 잘지 않고 다음 줄로 넘긴다. */
    "#view-watch .wmeta .wsec{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}",
    /* ④ 분석 카드 접기 */
    ".odds.uishut>:not(.uikeep):not(.uicardbtn){display:none!important}",
    ".uicardbtn{display:block;width:100%;min-height:40px;margin-top:4px;border:1px solid var(--line);border-radius:10px;background:none;color:var(--ink);font-size:13px;cursor:pointer}",
    /* ⑥ 탭 목록으로 돌아가는 떠 있는 버튼(2026-12-19 07:13 개발 작업, 후보 9) + 기간 고르기 버튼 누르기 쉽게(31px → 36px) */
    "#uiTop{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:40;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--soft);background:var(--panel);color:var(--ink);font-size:13px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:pointer}",
    "#uiTop[hidden]{display:none}",
    "#uiTop:focus-visible{outline:2px solid var(--ma20);outline-offset:2px}",
    ".seg button{min-height:36px}",
    /* ⑨ 누르는 면적 넓히기(2026-12-19 08:10 개발 작업, 로드맵 J 남은 것). 폭 390px 에서 잰 높이: 뉴스 제목 링크 21px · 종목 버튼(MU 차트 등) 30px ·
       "자세히" 32px · 바로가기 줄 34px · 비교 종목·시가총액 구간 버튼 34.8px · 일정 "별 기준 보기" 32.8px → 모두 40px 이상.
       제목 링크는 위아래 안쪽 여백 10px 을 같은 크기의 바깥 음수 여백으로 상쇄해 글자 위치·줄 간격은 그대로 두고 누르는 칸만 키운다. */
    "a.ntitle{display:block;position:relative;padding:10px 0;margin:-10px 0;-webkit-tap-highlight-color:rgba(127,178,255,.15)}",
    "button.ntick:not(.off){min-height:40px;padding:5px 12px}",   /* index.html 의 .ntick(30px) 보다 뒤·위에 있어야 해서 선택자를 한 단계 세게 */
    ".uimore{min-height:40px;padding:10px 0}",
    "#uiJump button{min-height:40px}",
    ".pick{min-height:40px}",
    "#calBody>.tog{min-height:40px}",
    /* ⑧ 넓은 화면(태블릿·PC) 배치(2026-12-19 07:50 개발 작업, 후보 10 · 로드맵 W). 화면 폭 820px 미만(휴대폰)에는 아무것도 바뀌지 않는다.
       820px 이상: 본문 폭 760 → 1280px, 카드 목록(관심종목·시장 탐색·뉴스·일정·보고서)을 2칸으로.
       1100px 이상: 차트 탭은 왼쪽(실시간 차트·관련 뉴스·지표) / 오른쪽(가능성 보기 카드), 비교 탭은 왼쪽(차트·표·24시간 등락) / 오른쪽(시장·섹터와 견주기), 그 아래 표는 ⑧-4 대로 두 칸씩.
       오른쪽 칸이 실제로 있을 때만 wide() 가 .ui2col 을 붙인다. 마지막 줄(1fr)은 오른쪽 칸이 더 길 때 남는 높이를 받아 왼쪽 칸 사이가 벌어지지 않게 한다. */
    "@media (min-width:820px){",
    /* 2026-12-19 19:31: 아티팩트 서비스가 올린 페이지를 바깥 문서 틀로 다시 감싸, index.html 의 .wrap{max-width:760px} 가 body 안(이 규칙보다 뒤)에 놓인다. 순서와 상관없이 이기게 선택자를 세게 한다. */
    "html body .wrap{max-width:1280px}",
    "#watchList,#xList,#sList,#view-news .nlist,#view-calendar .callist,#view-report .rlist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;align-items:start}",
    "#view-lens,#xCoView{width:100%;max-width:860px}",
    "}",
    "@media (min-width:1100px){",
    "#view-chart.ui2col:not([hidden]),#view-compare.ui2col:not([hidden]){display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);grid-template-rows:repeat(40,auto) 1fr;gap:0 20px;align-items:start}",
    "#view-chart.ui2col>*,#view-compare.ui2col>*{grid-column:1;margin-bottom:16px;min-width:0}",
    "#view-chart.ui2col:not([hidden])::before{content:\"\";grid-column:1/-1;grid-row:2/5}",
    "#view-chart.ui2col>#list{grid-column:1/-1;grid-row:1}",
    "#view-chart.ui2col>#notice{grid-column:1/-1;grid-row:2}",
    "#view-chart.ui2col>#lagNote{grid-column:1/-1;grid-row:3}",
    "#view-chart.ui2col>#uiJump{grid-column:1/-1;grid-row:4;position:static}",
    "#view-chart.ui2col>#odds{grid-column:2;grid-row:5/-1}",
    /* ⑧-3 넓은 화면 바로가기 줄 따라오기(2026-12-19 19:52 개발 작업). grid 칸 안에서는 sticky 가 그 칸 밖으로 못 나가므로,
       화면 위로 지나가면 jumpFloat() 가 .uifix(화면 맨 위 고정)를 붙이고 같은 높이의 빈 칸 #uiJumpPh 를 4번째 줄에 둔다(아래 내용이 들썩이지 않게). */
    "#view-chart.ui2col>#uiJumpPh{grid-column:1/-1;grid-row:4}",
    "#view-chart.ui2col>#uiJump.uifix{position:fixed;top:0;z-index:30;margin:0;box-shadow:0 1px 0 var(--line),0 6px 12px rgba(0,0,0,.35)}",
    "#view-chart.ui2col>#foot{grid-column:1/-1}",
    "#view-compare.ui2col>.lead{grid-column:1/-1;grid-row:1}",
    /* ⑧-4 비교 탭 아래쪽 표도 두 칸씩 나란히(2026-12-22 05:55 개발 작업, 로드맵 W). 예전엔 섹터 표(#cmpRelBox)가 끝난 뒤 오른쪽 칸이 끝까지 비어 있었다.
       1~29번째 줄 = 위쪽(왼쪽 그래프·등락률·24시간), 30번째 줄(1fr) = 오른쪽 섹터 표가 더 길 때 남는 높이, 31번째 줄부터 = 낙폭|월별 · 나스닥|실적 · 원화|적립 · 연속|요일 · 밤사이·장중(35, 가로 전체) · 이동평균선과의 거리(36, 가로 전체) · 거래량 많았던 날 뒤(37, 가로 전체) · 신고가·신저가(38, 가로 전체) · 들고 있었다면(39, 가로 전체) · 섞어 담았다면(40, 가로 전체).
       31~34번째 줄의 짝(낙폭|월별 · 나스닥|실적 · 원화|적립 · 연속|요일)은 cmphide.js 의 CMH_WIDE 와 같은 순서다 — 표를 감추면 그 파일이 보이는 표끼리 다시 짝짓는다. 짝을 바꾸거나 더하면 CMH_WIDE 도 맞춘다(2026-12-23 08:11 개발 작업).
       #cmpDdBox 뒤에 새로 생기는 표는 따로 정하지 않으면 42번째 줄(맨 아래 가로 전체)에 놓인다 — 둘 이상 더하면 여기에 줄 번호를 정한다. */
    "#view-compare.ui2col:not([hidden]){grid-template-rows:repeat(29,auto) 1fr repeat(17,auto)}",
    "#view-compare.ui2col>#cmpRelBox{grid-column:2;grid-row:2/31}",
    "#view-compare.ui2col>#cmpDdBox{grid-row:31}",
    "#view-compare.ui2col>#cmpDdBox~*{grid-column:1/-1;grid-row:42}",
    "#view-compare.ui2col>#cmpMonBox{grid-column:2;grid-row:31}",
    "#view-compare.ui2col>#cmpUdBox{grid-column:1;grid-row:32}",
    "#view-compare.ui2col>#cmpEmBox{grid-column:2;grid-row:32}",
    "#view-compare.ui2col>#cmpKrwBox{grid-column:1;grid-row:33}",
    "#view-compare.ui2col>#cmpDcaBox{grid-column:2;grid-row:33}",
    "#view-compare.ui2col>#cmpStkBox{grid-column:1;grid-row:34}",   /* 연속|요일 (2026-12-22 08:12 개발 작업) */
    "#view-compare.ui2col>#cmpWkdBox{grid-column:2;grid-row:34}",
    "#view-compare.ui2col>#cmpGapBox{grid-column:1/-1;grid-row:35}",   /* 밤사이·장중 — 6칸 표라 가로 전체 (2026-12-22 08:51 개발 작업) */
    "#view-compare.ui2col>#cmpMavBox{grid-column:1/-1;grid-row:36}",   /* 이동평균선과의 거리 — 5칸 표라 가로 전체 (2026-12-22 09:31 개발 작업) */
    "#view-compare.ui2col>#cmpVspBox{grid-column:1/-1;grid-row:37}",   /* 거래량 많았던 날 뒤 — 5칸 표라 가로 전체 (2026-12-22 11:10 개발 작업) */
    "#view-compare.ui2col>#cmpHilBox{grid-column:1/-1;grid-row:38}",   /* 신고가 · 신저가 — 5칸 표라 가로 전체 (2026-12-22 11:50 개발 작업) */
    "#view-compare.ui2col>#cmpHoldBox{grid-column:1/-1;grid-row:39}",   /* 들고 있었다면 — 5칸 표라 가로 전체 (2026-12-22 12:51 개발 작업) */
    "#view-compare.ui2col>#cmpMixBox{grid-column:1/-1;grid-row:40}",   /* 섞어 담았다면 — 가로 전체 (2026-12-22 13:35 개발 작업) */
    "#view-compare.ui2col>#cmpFinBox{grid-column:1/-1;grid-row:41}",   /* 실적 · 주가 배수 — 5칸 표라 가로 전체 (2026-12-22 개발 작업) */
    "#view-compare.ui2col>#cmpYtdBox{grid-column:1/-1;grid-row:43}",   /* 올해 들어 · 분기별 — RSI·밴드 표(42번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    "#view-compare.ui2col>#cmpWkyBox{grid-column:1/-1;grid-row:44}",   /* 한 주 단위 — 올해 표(43번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    "#view-compare.ui2col>#cmpDrgBox{grid-column:1/-1;grid-row:45}",   /* 하루 폭 — 한 주 단위 표(44번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    "#view-compare.ui2col>#cmpMcxBox{grid-column:1/-1;grid-row:46}",   /* MACD · 신호선 — 하루 폭 표(45번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    "#view-compare.ui2col>#cmpVrlBox{grid-column:1/-1;grid-row:47}",
    "#view-compare.ui2col>#cmpRtdBox{grid-column:1/-1;grid-row:48}",
    "#view-compare.ui2col>#cmpRkrBox{grid-column:1/-1;grid-row:49}",   /* 수익과 흔들림 — 등락 분포 표(48번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */     /* 등락 분포 — 요즘 흔들림 표(47번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */   /* 요즘 흔들림 — MACD 표(46번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    "#view-compare.ui2col>#cmpDgrBox{grid-column:1/-1;grid-row:50}",   /* 날마다 등락 — 수익과 흔들림 표(49번째 줄) 아래 가로 전체 (2026-12-23 개발 작업) */
    /* ⑧-2 렌즈 탭 넓은 배치(2026-12-19 19:31 개발 작업, 로드맵 W 남은 일). 1100px 이상에서 렌즈 카드를 2단(신문처럼 왼쪽 단을 채운 뒤 오른쪽 단)으로.
       카드가 아닌 줄(제목·설명·커넥터 안내)과 첫 카드(규칙서 점검 요약)는 두 단을 가로질러 위에 둔다. 카드 한 장이 두 단으로 쪼개지지 않게 한다.
       #lensBody 의 인라인 display:flex 를 이기려고 !important 를 쓴다(이 미디어 조건 안에서만). 휴대폰·820~1099px 은 그대로 한 단. */
    "#view-lens{max-width:none}",
    "#lensBody{display:block!important;column-count:2;column-gap:20px}",
    "#lensBody>*{break-inside:avoid;margin:0 0 12px}",
    "#lensBody>:not(section),#lensBody>section:first-of-type{column-span:all}",
    /* ⑧-2b 규칙서 점검 카드 안 단계 줄 2단(2026-12-31 11:10 개발 작업, 로드맵 W). 가로 전체 카드에 0~7단계 8줄이 한 줄씩 늘어서 오른쪽이 비고 카드가 길었다.
       왼쪽 단 0~3단계, 오른쪽 단 4~7단계(위→아래로 읽고 오른쪽으로 — 문서 순서 그대로). 제목·설명·맨 아래 "어디서 멈춥니다" 글은 두 단을 가로지른다.
       줄 수가 8이 아니면(9번째 이후) 자동 배치로 아래에 붙는다. lens.js(paintGate) 는 건드리지 않는다. 1100px 미만 · 휴대폰은 그대로 한 단 */
    "#lensBody>section:first-of-type:has(>div.lrow){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:24px;align-content:start}",
    "#lensBody>section:first-of-type:has(>div.lrow)>:not(div.lrow){grid-column:1/-1}",
    "#lensBody>section:first-of-type>div.lrow{align-content:flex-start}",   /* 같은 줄 옆 칸이 길 때 설명 글이 아래로 벌어지지 않게 */
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(-n+4){grid-column:1}",
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(n+5):nth-of-type(-n+8){grid-column:2}",
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(1),#lensBody>section:first-of-type>div.lrow:nth-of-type(5){grid-row:3}",
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(2),#lensBody>section:first-of-type>div.lrow:nth-of-type(6){grid-row:4}",
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(3),#lensBody>section:first-of-type>div.lrow:nth-of-type(7){grid-row:5}",
    "#lensBody>section:first-of-type>div.lrow:nth-of-type(4),#lensBody>section:first-of-type>div.lrow:nth-of-type(8){grid-row:6}",
    "}"
  ].join("\n");
  document.head.appendChild(css);

  /* ① 실시간 차트 버튼 정리 */
  function rtLayout() {
    const box = $("#rtBox"), cv = $("#rtCv"); if (!box || !cv || box.dataset.ui) return;
    const bars = box.querySelectorAll(".rtbar"); if (bars.length < 2) return;
    box.dataset.ui = "1";
    const top = bars[0], lines = bars[1];
    top.classList.add("uirow");
    /* 24시간·정규장 과 봉 간격 사이에 얇은 구분선 */
    const firstIv = top.querySelector("[data-iv]"); if (firstIv) { const s = document.createElement("span"); s.className = "uisep"; s.setAttribute("aria-hidden", "true"); top.insertBefore(s, firstIv); }
    /* 새로 고침·자동 갱신은 차트 아래 줄의 맨 앞으로 */
    const now = $("#rtNow"), auto = top.querySelector(".nauto");
    lines.classList.add("uirow");
    const sep = document.createElement("span"); sep.className = "uisep"; sep.setAttribute("aria-hidden", "true");
    if (auto) lines.insertBefore(auto, lines.firstChild);
    if (now) lines.insertBefore(now, lines.firstChild);
    if (now || auto) lines.insertBefore(sep, lines.children[(now ? 1 : 0) + (auto ? 1 : 0)]);
    /* 확대·이동 버튼을 선 버튼보다 앞으로(자주 쓰는 순서) */
    const zs = [...lines.querySelectorAll(".zb")];
    if (zs.length) { const ref = lines.querySelector("[data-line]"); zs.forEach(z => lines.insertBefore(z, ref)); const s2 = sep.cloneNode(); lines.insertBefore(s2, ref); }
    cv.after(lines);
    try { window.dispatchEvent(new Event("resize")); } catch (e) {}
  }

  /* ② 긴 설명 접기 */
  const KEEP = /본 데이터는 실시간이 아닐 수 있으며/;
  const SEL = ".foot,.rtlegend,.rtcap,.onote,.wqnote,.lnote,.calmktn,.cnote,.xnote,.note";
  function isRed(e) {
    for (const x of e.querySelectorAll("*")) { const c = getComputedStyle(x).color; const m = c.match(/\d+/g); if (m && +m[0] > 200 && +m[1] < 140) return true; }
    return false;
  }
  function foldOne(e) {
    if (e.closest("#uiJump") || e.closest("summary")) return;
    const txt = e.textContent || "";
    let btn = e.nextElementSibling && e.nextElementSibling.classList.contains("uimore") ? e.nextElementSibling : null;
    const want = txt.length > 110 && !KEEP.test(txt) && !e.hidden && !isRed(e) && !e.classList.contains("uierr");   /* 오류 줄은 2줄로 자르지 않는다(진단까지 보이게) */
    if (!want) { e.classList.remove("uifold", "uiopen"); if (btn) btn.remove(); return; }
    e.classList.add("uifold");
    if (!btn) {
      btn = document.createElement("button"); btn.type = "button"; btn.className = "uimore";
      btn.addEventListener("click", () => { const o = !e.classList.contains("uiopen"); e.classList.toggle("uiopen", o); btn.textContent = o ? "접기 ▴" : "자세히 ▾"; btn.setAttribute("aria-expanded", String(o)); });
      btn.setAttribute("aria-expanded", "false");
      e.after(btn);
    }
    const o = e.classList.contains("uiopen"), lab = o ? "접기 ▴" : "자세히 ▾";
    if (btn.textContent !== lab) btn.textContent = lab;
    /* 실제로 2줄을 넘지 않으면 버튼 숨김(값이 바뀔 때만 써서 감시가 되풀이되지 않게) */
    const hide = !o && !!e.offsetParent && e.scrollHeight <= e.clientHeight + 2;
    if (btn.hidden !== hide) btn.hidden = hide;
  }
  function foldAll() {
    document.querySelectorAll(SEL).forEach(foldOne);
    document.querySelectorAll(".view p").forEach(p => { if (p.matches(SEL) || p.classList.contains("uifold") && p.dataset.uiAuto) return;
      const fs = parseFloat(getComputedStyle(p).fontSize); if (fs / (window.tszK || 1) <= 12.51 && (p.textContent || "").length > 160) { p.dataset.uiAuto = "1"; foldOne(p); } });
    document.querySelectorAll("p[data-ui-auto]").forEach(foldOne);
  }

  /* ③ 차트 탭 바로가기 (2026-12-30 21:51 개발 작업: "MFI" → #chartMfz 더함, mfizone.js 칸) */
  const JUMPS = [["요약", "#glance"], ["차트", "#rtBox"], ["뉴스", "#chartNews"], ["신호", "#odds"], ["확률", "#odds .odcard:nth-of-type(4), #odds [data-od='opt']"], ["지표", "#stats"],
    ["평단", "#chartAvc"], ["낙폭", "#chartDd"], ["월별", "#chartMon"], ["나스닥", "#chartUd"], ["평소", "#chartMv"], ["실적", "#chartEm"], ["원화", "#chartKrw"], ["적립", "#chartDca"], ["연속", "#chartStk"], ["요일", "#chartWkd"], ["월말·만기", "#chartMtn"], ["갭", "#chartGap"], ["평균선", "#chartMav"], ["거래량", "#chartVsp"], ["신고가", "#chartHil"], ["보유", "#chartHold"], ["레버리지", "#chartLev"], ["날짜", "#chartDsp"], ["닿기", "#chartRch"], ["경제", "#chartEcm"], ["하락", "#chartDfp"], ["큰 날", "#chartBst"], ["상대", "#chartRsl"], ["흔들림", "#chartVrl"], ["하루 폭", "#chartDrg"], ["주간", "#chartWky"], ["RSI", "#chartRsz"], ["밴드", "#chartBdz"], ["MACD", "#chartMcx"], ["올해", "#chartYtd"], ["분포", "#chartRtd"], ["수익·흔들림", "#chartRkr"], ["베타", "#chartBtr"], ["달력", "#chartDcl"], ["비용", "#chartFee"], ["바뀔 값", "#chartFlp"], ["따라 팔기", "#chartTrl"], ["거래 쏠림", "#chartVsd"], ["잠잠", "#chartSqz"], ["멈춘 가격", "#chartStz"], ["엇갈림", "#chartDvw"], ["그날부터", "#chartAvf"], ["ADX", "#chartAdx"], ["캔들", "#chartCdl"], ["큰 등락", "#chartBmv"], ["다음 날", "#chartNxd"], ["MFI", "#chartMfz"], ["SAR", "#chartPsr"], ["스토캐스틱", "#chartSkz"], ["CCI", "#chartCcz"], ["아룬", "#chartAro"], ["켈트너", "#chartKlt"], ["CMF", "#chartCmf"], ["OBV", "#chartObv"], ["ROC", "#chartRoc"], ["일목", "#chartIch"], ["하이킨", "#chartHak"], ["슈퍼트렌드", "#chartSpt"], ["돈치안", "#chartDch"], ["보텍스", "#chartVtx"], ["초피니스", "#chartChp"], ["TRIX", "#chartTrx"], ["UO", "#chartUoz"], ["%R", "#chartWrz"]];   // 아래쪽 "기록" 칸 3개와 맨 위 한눈에 보기(2026-12-22 개발 작업)
  function jumpBar() {
    const v = $("#view-chart"); if (!v || $("#uiJump")) return;
    const bar = document.createElement("nav"); bar.id = "uiJump"; bar.setAttribute("aria-label", "차트 탭 바로가기");
    JUMPS.forEach(([t, q]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.dataset.jump = t;
      b.addEventListener("click", () => { let el = null; try { el = document.querySelector(q.split(",")[0]); if (t === "확률") el = optCard() || el; } catch (e) {}
        if (el && el.tagName === "DETAILS" && !el.open) el.open = true;   // 월별 표는 접혀 있으면 펼친다
        if (el) { jumpPick = { name: t, y: null }; const y = el.getBoundingClientRect().top + scrollY - bar.offsetHeight - 6; scrollTo({ top: y, behavior: "smooth" }); jumpAim(el, bar, t); jumpSpy(); } });
      bar.appendChild(b); });
    const hero = v.querySelector(".hero"); (hero || v.firstElementChild).before(bar);
  }
  /* ③-2 누른 뒤 3초 동안(또는 제자리 0.6초) 목표 칸이 바로가기 줄 바로 아래(±2px)에 오도록 다시 맞춘다. 사람이 화면을 만지면 바로 멈춘다.
     목표 칸이 다시 그려져 바뀌면(옵션 카드 등) 같은 이름의 칸을 다시 찾는다. 판정은 전역 uiJumpAim. */
  let aimRun = 0;
  /* ③-3 지금 보는 칸의 버튼을 흰색으로(aria-current). 칸이 없거나 숨어 있는 버튼(뉴스 없는 종목 등)은 감춘다 — 예전엔 누르면 엉뚱하게 20px 쯤만 움직였다.
     방금 누른 버튼(jumpPick)은 사람이 다시 스크롤할 때까지 그대로 표시한다(페이지 끝이라 위까지 못 올라오는 칸도 누른 이름이 맞게).
     2단 배치(ui2col)는 두 칸이 나란히라 "지금 칸"이 하나가 아니므로 누른 버튼만 표시한다. */
  let jumpPick = null, jumpNow = "";
  function jumpEl(t, q) { let x = null; try { x = t === "확률" ? optCard() : document.querySelector(q.split(",")[0]); } catch (e) {} return x && x.offsetHeight ? x : null; }
  function jumpSpy() {
    const bar = $("#uiJump"), v = $("#view-chart"); if (!bar || !v || v.hidden) return;
    const list = [];
    JUMPS.forEach(([t, q]) => { const b = bar.querySelector('[data-jump="' + t + '"]'), el = jumpEl(t, q); if (!b) return;
      if (b.hidden !== !el) b.hidden = !el; if (el) list.push({ name: t, top: el.getBoundingClientRect().top }); });
    if (jumpPick && jumpPick.y != null && Math.abs(scrollY - jumpPick.y) > 4) jumpPick = null;
    const maxY = document.documentElement.scrollHeight - innerHeight;
    const cur = jumpPick ? jumpPick.name : v.classList.contains("ui2col") ? "" : uiJumpCur(list, bar.getBoundingClientRect().bottom + 40, scrollY >= maxY - 2);
    if (cur === jumpNow) return; jumpNow = cur;
    [...bar.children].forEach(b => { const on = b.dataset.jump === cur; if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      if (on) bar.scrollTo({ left: b.offsetLeft - bar.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: "auto" }); });
    if (!cur) bar.scrollLeft = 0;
  }
  function jumpAim(el, bar, label) {
    const run = ++aimRun, t0 = Date.now(); let lastY = scrollY, okSince = 0, stop = false;
    const ev = ["wheel", "touchstart", "keydown", "pointerdown"], quit = () => { stop = true; };
    setTimeout(() => ev.forEach(n => addEventListener(n, quit, { passive: true, once: true })), 0);   // 방금 누른 그 클릭은 세지 않는다
    const done = () => { ev.forEach(n => removeEventListener(n, quit)); if (run === aimRun && jumpPick) { jumpPick.y = scrollY; jumpSpy(); } };
    const find = () => { if (el && el.isConnected) return el; let x = null; try { const q = (JUMPS.find(j => j[0] === label) || [])[1]; x = q ? document.querySelector(q.split(",")[0]) : null; if (label === "확률") x = optCard() || x; } catch (e) {} return x; };
    const step = () => {
      if (stop || run !== aimRun || typeof currentTab !== "undefined" && currentTab !== "chart" || Date.now() - t0 > 3000) { done(); return; }
      const target = find(); if (!target || !target.offsetHeight) { done(); return; }
      el = target;
      const y = scrollY, moved = Math.abs(y - lastY) > 0.5; lastY = y;
      const maxY = document.documentElement.scrollHeight - innerHeight;
      const a = uiJumpAim(target.getBoundingClientRect().top - bar.offsetHeight - 6, y, maxY, moved);
      if (a.act === "fix") { scrollTo({ top: a.to, behavior: "auto" }); lastY = scrollY; okSince = 0; }
      else if (a.act === "ok") { if (!okSince) okSince = Date.now(); else if (Date.now() - okSince > 600) { done(); return; } }
      else okSince = 0;
      setTimeout(step, 80);
    };
    setTimeout(step, 120);
  }
  function optCard() { const w = $("#odds"); if (!w) return null; return [...w.children].find(c => /옵션 시장/.test(c.textContent.slice(0, 40))) || null; }

  /* ④ 차트 탭 분석 카드: 첫 카드(신호 모아보기)만 펼치고 나머지는 제목·핵심 숫자만. 펼친 카드는 이 기기에 기억 */
  const OKEY = "ui-odds-open";
  const openSet = () => { try { return new Set(JSON.parse(localStorage.getItem(OKEY) || "[0]")); } catch (e) { return new Set([0]); } };
  function cards() {
    const w = $("#odds"); if (!w) return;
    const S = openSet();
    [...w.children].filter(c => c.classList.contains("odds")).forEach((c, i) => {
      if (!c.firstElementChild) return;
      c.firstElementChild.classList.add("uikeep");
      const dl = c.querySelector(":scope>dl.orow"); if (dl) dl.classList.add("uikeep");
      [...c.children].forEach(k => { if (!k.classList.contains("uikeep") && k.tagName !== "UL" && (k.classList.contains("uierr") || /^\s*⚑/.test(k.textContent || "") || isRed(k))) k.classList.add("uikeep"); });   /* 경고·오류 줄(.uierr — 커넥터 실패 안내)은 접어도 보이게(2026-12-19 15:10) */
      [...c.children].forEach(k => { if (k.classList.contains("uikeep") && !k.classList.contains("uierr") && k !== c.firstElementChild && !k.matches("dl.orow") && !/^\s*⚑/.test(k.textContent || "") && !isRed(k)) k.classList.remove("uikeep"); });   /* 오류가 풀려 다시 정상 값이 되면 그 줄은 다시 접힘 대상 */
      let b = c.querySelector(":scope>.uicardbtn");
      if (!b) { b = document.createElement("button"); b.type = "button"; b.className = "uicardbtn";
        b.addEventListener("click", () => { const S2 = openSet(), o = c.classList.contains("uishut"); if (o) S2.add(i); else S2.delete(i);
          try { localStorage.setItem(OKEY, JSON.stringify([...S2])); } catch (e) {}
          c.classList.toggle("uishut", !o); if (o) requestAnimationFrame(() => { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }); b.textContent = o ? "접기 ▴" : "그림·설명 펼치기 ▾"; b.setAttribute("aria-expanded", String(o)); if (!o) c.scrollIntoView({ block: "nearest" }); });
        c.appendChild(b); }
      else if (b !== c.lastElementChild) c.appendChild(b);
      const shut = !S.has(i);
      if (c.classList.contains("uishut") !== shut) c.classList.toggle("uishut", shut);
      const lab = shut ? "그림·설명 펼치기 ▾" : "접기 ▴"; if (b.textContent !== lab) { b.textContent = lab; b.setAttribute("aria-expanded", String(!shut)); }
      /* 펼쳐도 더 보일 것이 없는 카드(예: 오류 한 줄만 있는 옵션 카드)는 펼치기 버튼을 숨긴다(2026-12-19 15:10) */
      const more = [...c.children].some(k => k !== b && !k.classList.contains("uikeep")), disp = more ? "" : "none"; if (b.style.display !== disp) b.style.display = disp;
    });
  }

  /* ⑥ 탭 목록으로 돌아가기: 화면을 1.5배 넘게 내려가면 오른쪽 아래에 버튼이 나타나고, 누르면 맨 위(탭 8개)로 올라가 지금 탭에 초점을 둔다.
     일정·시장 탐색·뉴스처럼 긴 탭(390px 폭에서 4,500~9,800px)에서 탭을 바꾸려고 끝까지 밀어 올리지 않아도 되게 한다. 키보드가 떠 있는 동안(입력 칸 초점)은 숨긴다. */
  function topBtn() {
    if ($("#uiTop")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "uiTop"; b.hidden = true;
    b.textContent = "▲ 탭 목록"; b.setAttribute("aria-label", "맨 위 탭 목록으로 올라가기");
    b.addEventListener("click", () => {
      let smooth = true; try { smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
      scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
      const cur = document.querySelector('#tabs button[aria-selected="true"]'); if (cur) { try { cur.focus({ preventScroll: true }); } catch (e) {} }
      b.hidden = true;
    });
    document.body.appendChild(b);
    let raf = 0;
    const check = () => { raf = 0; const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      const want = scrollY > innerHeight * 1.5 && !typing; if (b.hidden === want) b.hidden = !want; };
    const ask = () => { if (!raf) raf = requestAnimationFrame(check); };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    document.addEventListener("focusin", ask); document.addEventListener("focusout", () => setTimeout(ask, 50));
    check();
  }

  /* ⑧ 넓은 화면 2단: 오른쪽 칸이 될 상자(차트 탭 #odds, 비교 탭 #cmpRelBox)가 보일 때만 .ui2col 을 붙인다.
     붙이거나 뗄 때 칸 폭이 바뀌므로 캔버스 차트가 새 폭으로 다시 그려지게 resize 를 한 번 알린다(상태가 바뀔 때만 — 되풀이하지 않는다). */
  function uiWideWant(width, hasSide) { return width >= 1100 && !!hasSide; }
  function wide() {
    let changed = false;
    [["#view-chart", "#odds"], ["#view-compare", "#cmpRelBox"]].forEach(([vq, sq]) => {
      const v = $(vq); if (!v) return;
      const side = v.querySelector(":scope > " + sq), shown = !!side && !side.hidden && getComputedStyle(side).display !== "none" && side.childElementCount > 0;
      const want = uiWideWant(window.innerWidth, shown);
      if (v.classList.contains("ui2col") !== want) { v.classList.toggle("ui2col", want); if (!v.hidden) changed = true; }
    });
    if (changed) { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }
  }

  /* ⑧-3 넓은 화면 바로가기 줄 따라오기(위 CSS ⑧-3 설명). 휴대폰·820~1099px 은 원래 sticky 가 되므로 손대지 않는다.
     바꾸는 것은 #uiJump 의 class uifix 와 style left·width, 빈 칸 #uiJumpPh 뿐이다. 2단이 풀리거나 차트 탭을 떠나면 모두 되돌린다. */
  function jumpFloat() {
    const bar = $("#uiJump"), v = $("#view-chart"); if (!bar || !v) return;
    let ph = $("#uiJumpPh");
    const on = v.classList.contains("ui2col") && !v.hidden && window.innerWidth >= 1100, fixed = bar.classList.contains("uifix");
    const off = () => { bar.classList.remove("uifix"); bar.style.left = ""; bar.style.width = ""; if (ph) { ph.remove(); ph = null; } };
    if (!on) { if (fixed || ph) off(); return; }
    const top = (fixed && ph ? ph : bar).getBoundingClientRect().top;
    const want = uiJumpFixWant(top, true);
    if (want && !fixed) {
      if (!ph) { ph = document.createElement("div"); ph.id = "uiJumpPh"; ph.setAttribute("aria-hidden", "true"); }
      ph.style.height = bar.offsetHeight + "px"; bar.before(ph); bar.classList.add("uifix");
    } else if (!want && fixed) off();
    if (bar.classList.contains("uifix")) {
      const r = v.getBoundingClientRect(), L = Math.round(r.left) + "px", W = Math.round(r.width) + "px";
      if (bar.style.left !== L) bar.style.left = L; if (bar.style.width !== W) bar.style.width = W;
    }
  }
  let jfRaf = 0;
  const jfAsk = () => { if (!jfRaf) jfRaf = requestAnimationFrame(() => { jfRaf = 0; try { jumpFloat(); jumpSpy(); } catch (e) {} }); };
  addEventListener("scroll", jfAsk, { passive: true }); addEventListener("resize", jfAsk);

  /* ⑩ 불러오는 중 칸 찾기(맨 위 ⑩ 설명). 글자 노드 중 "중"이 든 것의 부모 칸만 본다. 스타일·스크립트·입력 칸은 빼고, 글자가 바뀌면 시작 시각을 다시 잰다. */
  const loadCss = document.createElement("style");
  loadCss.textContent = [
    ".uiload::before{content:\"\";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--ma20);margin-right:7px;vertical-align:.1em;animation:uipulse 1.2s ease-in-out infinite}",
    "@keyframes uipulse{0%,100%{opacity:1}50%{opacity:.25}}",
    ".uiload:not(button)[data-uislow]::after{content:\" · \" attr(data-uislow) \"초째 — 연결이 느리거나 멈췄을 수 있어요. 오래 그대로면 탭을 다시 열거나 화면을 새로 고침해 주세요.\";color:var(--ma5)}",
    ".uiload.uiwait::before{background:none;border:1.5px solid var(--ma20);width:6px;height:6px;animation:none}",
    ".uiload.uiwait:not(button)[data-uislow]::after{content:\" · \" attr(data-uislow) \"초째 대기 — 앞 단계가 끝나지 않았을 수 있어요. 오래 그대로면 '다시 계산'을 누르거나 탭을 다시 열어 주세요.\";color:var(--ma5)}",
    "@media (prefers-reduced-motion:reduce){.uiload::before{animation:none}}"
  ].join("\n");
  document.head.appendChild(loadCss);
  const LOAD_SKIP = /^(STYLE|SCRIPT|TEXTAREA|INPUT|SELECT|OPTION|NOSCRIPT)$/;
  function loadMark() {
    const seen = new Set(), now = Date.now();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue && n.nodeValue.indexOf("중") >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const e = n.parentElement; if (!e || seen.has(e) || LOAD_SKIP.test(e.tagName) || e.closest("style,script")) continue;
      seen.add(e);
      const txt = e.textContent;
      const kind = uiLoadKind(txt);
      if (!kind) continue;
      if (!e.classList.contains("uiload") || e.dataset.uitext !== txt) { e.classList.add("uiload"); e.dataset.uitext = txt; e.dataset.uisince = String(now); e.removeAttribute("data-uislow"); e.setAttribute("aria-busy", "true"); }
      e.classList.toggle("uiwait", kind === "wait");
    }
    document.querySelectorAll(".uiload").forEach(e => { if (!seen.has(e) || !uiLoadKind(e.textContent)) { e.classList.remove("uiload", "uiwait"); e.removeAttribute("data-uislow"); e.removeAttribute("data-uitext"); e.removeAttribute("data-uisince"); e.removeAttribute("aria-busy"); } });
  }
  function loadTick() {
    const now = Date.now();
    document.querySelectorAll(".uiload").forEach(e => {
      if (e.dataset.uitext !== e.textContent) return;   /* 글자가 바뀌었으면 다음 loadMark 가 다시 잰다 */
      const s = uiLoadSlow(Number(e.dataset.uisince), now);
      if (s) { if (e.dataset.uislow !== String(s)) e.dataset.uislow = String(s); } else if (e.hasAttribute("data-uislow")) e.removeAttribute("data-uislow");
    });
  }
  setInterval(() => { if (!document.hidden) { try { loadTick(); } catch (e) {} } }, 2000);

  /* ⑪ 가장자리 흐림 붙이기(맨 위 ⑪ 설명). 처음 본 줄에만 scroll 듣기를 한 번 단다. class 만 바꾸므로 아래 MutationObserver(hidden 속성만 봄)를 다시 부르지 않는다. */
  const EDGE_SEL = "#list, #rtBox .rtbar.uirow, #rtCv ~ .rtbar.uirow";
  function edgeOne(e) {
    const s = uiEdgeSides(e.scrollLeft, e.clientWidth, e.scrollWidth);
    if (e.classList.contains("uiefL") !== s.l) e.classList.toggle("uiefL", s.l);
    if (e.classList.contains("uiefR") !== s.r) e.classList.toggle("uiefR", s.r);
  }
  /* ⑫ 바로가기 줄은 class 이름만 다르다(uifdL · uifdR — 덮개 보이기, 맨 위 ⑫ 설명). */
  const JUMP_SEL = "#uiJump, #cmpJump, #watchJump";
  function jumpEdgeOne(e) {
    const s = uiEdgeSides(e.scrollLeft, e.clientWidth, e.scrollWidth);
    if (e.classList.contains("uifdL") !== s.l) e.classList.toggle("uifdL", s.l);
    if (e.classList.contains("uifdR") !== s.r) e.classList.toggle("uifdR", s.r);
  }
  function edgeWatch(e, f) {
    if (!e.dataset.uief) { e.dataset.uief = "1"; let q = 0; e.addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(() => { q = 0; f(e); }); }, { passive: true }); }
    f(e);
  }
  function edges() {
    document.querySelectorAll(EDGE_SEL).forEach(e => edgeWatch(e, edgeOne));
    document.querySelectorAll(JUMP_SEL).forEach(e => edgeWatch(e, jumpEdgeOne));
  }

  /* ⑫ 떠 있는 버튼 높이만큼 body 아래 빈칸(위 uiFootPad). 화면 높이가 바뀌면 다시 0 부터 잰다. */
  const FLOAT_SEL = "#uiTop,#qfFloat,#symBack,#tabBack";
  let padNow = 0, padVh = 0, padRaf = 0;
  function footPad() {
    padRaf = 0;
    const vh = innerHeight; if (vh !== padVh) { padVh = vh; padNow = 0; }
    const tops = [];
    document.querySelectorAll(FLOAT_SEL).forEach(e => { if (e.hidden) return; const r = e.getBoundingClientRect(); if (r.height > 0 && r.width > 0) tops.push(r.top); });
    const next = uiFootPad(tops, vh, padNow);
    if (next !== padNow || (next && document.body.style.paddingBottom !== next + "px")) { padNow = next; document.body.style.paddingBottom = next ? next + "px" : ""; }
  }
  const footAsk = () => { if (!padRaf) padRaf = requestAnimationFrame(footPad); };
  addEventListener("scroll", footAsk, { passive: true }); addEventListener("resize", footAsk);

  let t = 0;
  function pass() { clearTimeout(t); t = setTimeout(() => { try { rtLayout(); jumpBar(); cards(); foldAll(); topBtn(); wide(); jumpFloat(); jumpSpy(); loadMark(); edges(); footAsk(); } catch (e) { console.log("ui.js", e); } }, 250); }
  new MutationObserver(m => { if (m.some(r => !(r.target.classList && (r.target.classList.contains("uimore"))))) pass(); }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
  addEventListener("resize", pass);
  document.addEventListener("click", e => { if (e.target.closest("[data-tab]")) pass(); });
  pass();
  if (typeof module === "object") module.exports = { KEEP, uiWideWant, uiJumpFixWant, uiJumpAim, uiJumpCur, uiLoadMatch, uiLoadKind, uiLoadSlow, uiEdgeSides, uiFootPad, UI_FOOTPAD_GAP };
})();
