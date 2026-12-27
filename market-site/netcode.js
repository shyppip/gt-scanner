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
// ── 연결이 돌아오면 끊겨서 못 받은 칸을 바로 다시 받기 (2026-12-27 13:31 개발 작업, 13:10 메모의 다음 후보 · 로드맵 J) ──
// 웹사이트판에서만: 브라우저가 "online"(인터넷 연결 돌아옴)을 알리면 1.5초 기다린 뒤, 화면에 있는 실패 줄 중
//   ① 끊김 · 중계 서버 실패 안내이고 ② topbar.js tpbFold 의 "다시 받기" 단추가 보이고 눌려 있지 않은 칸만 골라
//   그 단추를 (최대 8칸) 0.6초 간격으로 대신 누른다(단추가 이미 하는 잠금 · 10초 풀림을 그대로 씀). 화면 아래에 4초 동안 한 줄 안내.
// 다른 까닭(권한 · 앱에서 열어야 등)의 실패 칸은 건드리지 않는다. Claude 앱 안에서는 아무것도 하지 않는다.
const NET_FAIL_RE = /인터넷 연결이 끊겼|인터넷 연결 끊김|시세 중계 서버에 닿지 못/;
// list = [{ text, shown, busy }] → 다시 받을 칸의 번호 목록(node 테스트용)
function netBackPick(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((x, i) => { if (out.length < 8 && x && x.shown && !x.busy && NET_FAIL_RE.test(String(x.text || ""))) out.push(i); });
  return out;   // 한 번에 8칸까지(시세 서버에 한꺼번에 몰리지 않게)
}
function netBackSay(n) { return n > 0 ? "연결이 돌아왔습니다 · 못 받은 칸 " + n + "곳 다시 받는 중" : ""; }
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const C = window.claude;
  if (!C || C.site !== true) return;
  let tm = null;
  function toast(msg) {
    if (!msg) return;
    let el = document.getElementById("netBack");
    if (!el) {
      el = document.createElement("div"); el.id = "netBack"; el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;margin:0 auto;width:fit-content;z-index:60;max-width:calc(100vw - 32px);box-sizing:border-box;padding:10px 14px;border-radius:12px;background:var(--ink,#222);color:var(--bg,#fff);font-size:13px;line-height:1.4;box-shadow:0 2px 10px rgba(0,0,0,.25);text-align:center";
      document.body.appendChild(el);
    }
    el.textContent = msg; el.hidden = false; clearTimeout(el.tm); el.tm = setTimeout(() => { el.hidden = true; }, 4000);
  }
  function run() {
    const hosts = Array.from(document.querySelectorAll(".tpbfold")).filter(h => h.tpbF && h.isConnected);
    const info = hosts.map(h => { const f = h.tpbF; return { text: (f.say && f.say.textContent || "") + "\n" + (f.key || ""), shown: !h.hidden && !!f.again && !!f.redo && !f.redo.hidden, busy: !!(f.redo && f.redo.disabled) }; });
    const pick = netBackPick(info);
    toast(netBackSay(pick.length));
    pick.forEach((i, k) => setTimeout(() => { try { const f = hosts[i].tpbF; if (f && f.redo && !f.redo.disabled && !f.redo.hidden) f.redo.click(); } catch (e) {} }, k * 600));
  }
  window.addEventListener("online", () => { clearTimeout(tm); tm = setTimeout(run, 1500); });
})();
if (typeof module !== "undefined") module.exports = { netCodeOf, netBackPick, netBackSay };
