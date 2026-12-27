// netcode.js — 웹사이트판에서 인터넷이 끊겼거나 시세 중계 서버에 닿지 못한 실패에 이름표(코드)를 붙인다 (2026-12-27 13:10 개발 작업, 후보 12 · 로드맵 J).
// 까닭: 웹사이트판(standalone.js)은 시세를 브라우저 fetch 로 받는다. 휴대폰 데이터가 끊기거나 중계 서버에 닿지 못하면 브라우저가 코드 없는 오류
//   ("Failed to fetch" · "NetworkError …" · "Load failed")를 던지고, 카드마다 "받지 못함(코드 없음: Failed to fetch)"처럼 영어 원문이 그대로 보였다.
// 하는 일: window.claude.site === true(웹사이트판)일 때만 mcp.callTool 을 한 번 감싸, 코드 없는 연결 실패에 code 를 붙여 그대로 다시 던진다.
//   인터넷 끊김(navigator.onLine === false) → "offline", 그 밖의 연결 실패 → "network". 다른 오류 · 이미 code 가 있는 오류는 손대지 않는다.
//   이름표가 붙으면 각 카드가 이미 쓰는 ui.js connWhy(⑦-5)가 "인터넷 연결 끊김" · "시세 중계 서버에 닿지 못함" 안내를 같은 형식으로 보인다.
// Claude 앱 안(window.claude.site 없음)에서는 아무것도 하지 않는다 — 앱 화면은 예전과 똑같다.
// index.html 에서 다른 모든 js 보다 먼저 불러온다(웹사이트판 build.py 는 standalone.js 를 첫 <script> 앞에 넣으므로 standalone.js 바로 뒤가 된다).
// 앞서 시작된 호출도 감싸려고 window.claude.use 를 감싼다 — 다른 js 가 mcp 를 받기 전에 이 파일이 돈다.
// netCodeOf 는 node 로 테스트할 수 있다.
function netCodeOf(e, online) {
  if (!e || typeof e !== "object") return "";
  if (e.code) return String(e.code);
  const msg = String(e.message || ""), name = String(e.name || "");
  const net = /Failed to fetch|NetworkError|Load failed|Network request failed|network error|ERR_INTERNET_DISCONNECTED|ERR_NETWORK/i.test(msg) || (name === "TypeError" && /fetch/i.test(msg));
  if (!net) return "";
  return online === false ? "offline" : "network";
}
(function () {
  if (typeof window === "undefined") return;
  const C = window.claude;
  if (!C || C.site !== true || typeof C.use !== "function") return;   // Claude 앱 안이면 그대로
  const orig = C.use;
  C.use = async function (name) {
    const m = await orig.apply(this, arguments);
    if (name !== "mcp" || !m || typeof m.callTool !== "function" || m.__netTag) return m;
    const call = m.callTool;
    m.callTool = async function () {
      try { return await call.apply(m, arguments); }
      catch (e) {
        try { const c = netCodeOf(e, typeof navigator !== "undefined" ? navigator.onLine : undefined); if (c && e && typeof e === "object" && !e.code) e.code = c; } catch (x) {}
        throw e;
      }
    };
    m.__netTag = true;
    return m;
  };
})();
if (typeof module !== "undefined") module.exports = { netCodeOf };
