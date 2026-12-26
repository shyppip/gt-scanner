// favbar.js — 모든 탭 위 "즐겨찾기" 줄 (2026-12-22 개발 작업, 로드맵 J).
// 칸이 70개가 넘어 매번 탭을 고르고 바로가기 줄을 밀어야 했다. 자주 보는 칸·종목·"MU 낙폭" 같은 묶음을 ★ 로 골라 두면 탭 바로 아래에 버튼으로 나오고, 한 번 누르면 그 자리로 간다.
// 고르는 곳은 "찾기" 화면(quickfind.js): 찾은 줄 오른쪽의 ☆, 또는 "고르기"를 누른 뒤 기능 목록에서 바로. 순서 바꾸기·빼기도 거기서 한다.
// 가는 일은 quickfind.js 의 window.qfGo 가 그대로 한다(접힌 칸 펼치기·자리 맞춤·없는 칸 안내). 값을 계산하지 않고 커넥터·db 도 부르지 않는다.
// 고른 것은 이 기기에만 남는다(localStorage "ui-favs" = 글자 목록, "ui-favs-tip" = 안내를 닫음). 글자는 textContent 로만 넣는다.
// 모양: "탭:칸 이름"(QF_LIST 의 id) · "sym:MU"(종목 차트) · "MU>chart:낙폭·변동성"(그 종목으로 바꾼 뒤 그 칸).
// quickfind.js 다음(맨 끝)에 불러온다. favSplit·favClean·favToggle·favMove·favLabel 은 node 로 테스트할 수 있다.
const FAV_MAX = 12, FAV_SYM = /^[A-Z][A-Z0-9.\-]{0,9}$/;
// 버튼에 쓸 짧은 이름(없으면 칸 이름 그대로). 비교 탭의 "… 견주기"는 앞에 "비교"를 붙여 같은 이름의 차트 칸과 구분한다
const FAV_SHORT = { "이 종목 관련 뉴스": "종목 뉴스", "매물대 수익 분포": "매물대", "옵션 시장이 본 확률": "옵션 확률", "평균 단가 계산기": "평단 계산", "나스닥이 내린 날 · 오른 날": "나스닥 내린 날", "오늘 움직임, 평소와 견주면": "평소와 견주기", "실적 발표 때 움직임": "실적 때 움직임", "연속 오른 날 · 내린 날": "연속 등락", "요일별 하루 등락": "요일별", "밤사이 갭 · 갭 메움": "밤사이 갭", "밤사이 · 장중": "밤사이·장중", "이동평균선과의 거리": "평균선 거리", "거래량 많았던 날 뒤 움직임": "거래량 많은 날", "거래량 많았던 날": "거래량 많은 날", "신고가 · 신저가 뒤 움직임": "신고가·신저가", "신고가 · 신저가": "신고가·신저가", "레버리지, 오래 들면": "레버리지", "위·아래, 어디에 먼저 닿았나": "먼저 닿은 쪽", "경제 발표 날 움직임": "경제 발표 날", "시장·섹터와": "섹터", "실적 · 주가 배수": "주가 배수", "관심종목 모아보기": "모아보기", "내 보유 한눈에": "내 보유", "내 보유를 지난 1년에 대 보면": "보유 1년", "내 보유로 받는 배당": "보유 배당", "내가 정한 비중에 맞추려면": "목표 비중", "지금 모두 판다면 세금은": "세금", "일부만 판다면": "일부 팔기", "판 기록 · 확정 손익": "판 기록", "내 보유, 속을 열어 보면": "보유 속 보기", "적어 둔 값 백업 · 되살리기": "백업" };
// 글자 → {sym, feat}. 모르는 모양이면 null
function favSplit(id) {
  const t = typeof id === "string" ? id : ""; let sym = "", feat = t;
  if (t.startsWith("sym:")) { sym = t.slice(4); feat = ""; } else { const k = t.indexOf(">"); if (k > 0) { sym = t.slice(0, k); feat = t.slice(k + 1); } }
  return sym && !FAV_SYM.test(sym) || !sym && !feat ? null : { sym, feat };
}
// 저장된 글자 → 목록. 못 읽는 것·없어진 칸·겹침은 버리고, 종목이 붙는 것은 차트 탭 칸만, FAV_MAX 개까지
function favClean(text, list) {
  let j = null; try { j = JSON.parse(text); } catch (e) { return []; } if (!Array.isArray(j)) return [];
  const out = []; j.forEach(id => { const p = favSplit(id); if (!p || out.includes(id) || out.length >= FAV_MAX) return; const f = p.feat && list.find(x => x.id === p.feat); if (p.feat && (!f || p.sym && f.tab !== "chart")) return; out.push(id); }); return out;
}
// 있으면 빼고 없으면 맨 뒤에 넣는다. 가득 차면 그대로 두고 full
function favToggle(L, id) { return L.includes(id) ? { list: L.filter(x => x !== id), full: false } : L.length >= FAV_MAX ? { list: L, full: true } : { list: L.concat(id), full: false }; }
function favMove(L, id, d) { const i = L.indexOf(id), k = i + d; if (i < 0 || k < 0 || k >= L.length) return L; const o = L.slice(); o[i] = L[k]; o[k] = L[i]; return o; }
// 목록 한 항목 → {short 버튼 이름, full 온전한 이름}
function favLabel(id, list, tabs) {
  const p = favSplit(id); if (!p) return null; if (!p.feat) return { short: p.sym, full: p.sym + " 차트" };
  const f = list.find(x => x.id === p.feat); if (!f) return null;
  const pair = f.tab === "compare" && / 견주기$/.test(f.name), base = pair ? f.name.replace(/ 견주기$/, "") : f.name.replace(/^렌즈 — /, ""), s = (pair ? "비교 " : "") + (FAV_SHORT[base] || base), a = p.sym ? p.sym + " " : "";
  return { short: a + s, full: a + f.name + (f.tab ? " (" + tabs[f.tab] + " 탭)" : "") };
}
if (typeof module !== "undefined") module.exports = { FAV_MAX, FAV_SHORT, favSplit, favClean, favToggle, favMove, favLabel };

if (typeof document !== "undefined" && typeof window !== "undefined" && typeof window.qfGo === "function") (function () {
  const KEY = "ui-favs", TIP = "ui-favs-tip", tabs = document.getElementById("tabs"); if (!tabs) return;
  let L = [], canSave = true, tip = false, pick = false, msg = "";
  try { L = favClean(localStorage.getItem(KEY), QF_LIST); tip = localStorage.getItem(TIP) !== "1"; } catch (e) { canSave = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(L)); canSave = true; } catch (e) { canSave = false; } };
  const mk = (to, tag, text, cls) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; if (tag === "button") x.type = "button"; to.appendChild(x); return x; };
  const label = id => favLabel(id, QF_LIST, QF_TABS) || { short: id, full: id };
  const st = document.createElement("style");
  st.textContent = "#favBar{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:-6px 0}#favBar[hidden]{display:none}#favBar::-webkit-scrollbar{display:none}#favBar button{flex:0 0 auto;min-height:40px;padding:6px 13px;border-radius:999px;border:1px solid var(--line);background:var(--panel);font-size:13px;white-space:nowrap}#favBar button:active{background:var(--line)}"
    + "#favBar button[aria-current]{border-color:var(--ink);font-weight:600}#favBar .fvedit{background:none;color:var(--soft)}#favBar.fvtip{flex-wrap:wrap;align-items:center;font-size:13px;color:var(--soft)}#favBar.fvtip span{flex:1 1 100%}#favBar.fvtip .fvedit{color:var(--ink)}"
    + ".fvstar{flex:0 0 auto;width:44px;min-height:44px;font-size:19px;line-height:1;color:var(--muted)}.fvstar[aria-pressed=true]{color:var(--ma5)}.qfmap .wbtn[aria-pressed]::before{content:\"\\2606 \";color:var(--muted)}.qfmap .wbtn[aria-pressed=true]::before{content:\"\\2605 \";color:var(--ma5)}.qfmap .wbtn[aria-pressed=true]{border-color:var(--ma5)}"
    + "#qfOut .fvhead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}#qfOut .fvhead h2{margin:0}#qfOut .fvrow{gap:4px;padding:4px 0}#qfOut .fvrow span{flex:1 1 auto;min-width:0;padding:8px 0;font-size:14.5px;overflow-wrap:anywhere}#qfOut li.fvrow .wbtn{min-width:44px;min-height:44px;padding:6px 10px}#qfOut .fvwarn{color:var(--ma5)}";
  document.head.appendChild(st);
  const bar = document.createElement("nav"); bar.id = "favBar"; tabs.after(bar);

  function drawBar() {
    bar.textContent = ""; bar.className = ""; bar.setAttribute("aria-label", "즐겨찾기"); bar.hidden = !L.length && !(tip && canSave); if (bar.hidden) return;
    if (!L.length) {
      bar.className = "fvtip"; mk(bar, "span", "자주 보는 칸과 종목을 골라 두면 이 자리에 버튼으로 나옵니다.");
      mk(bar, "button", "☆ 즐겨찾기 고르기", "fvedit").addEventListener("click", () => window.qfOpen(true));
      mk(bar, "button", "안내 닫기", "fvedit").addEventListener("click", () => { tip = false; try { localStorage.setItem(TIP, "1"); } catch (e) {} drawBar(); const t = tabs.querySelector('[aria-selected="true"]'); if (t) t.focus({ preventScroll: true }); });
      return;
    }
    L.forEach(id => { const n = label(id), b = mk(bar, "button", n.short); b.dataset.fav = id; b.title = n.full; b.setAttribute("aria-label", n.full + "로 가기"); b.addEventListener("click", () => window.qfGo(id)); });
    const e = mk(bar, "button", "고치기", "fvedit"); e.setAttribute("aria-label", "즐겨찾기 고치기"); e.addEventListener("click", () => window.qfOpen(true)); mark();
  }
  // 지금 차트에 열린 종목의 버튼에 흰 테두리
  function mark() { const now = typeof currentTab !== "undefined" && currentTab === "chart" && typeof state !== "undefined" ? "sym:" + state.sym : ""; bar.querySelectorAll("[data-fav]").forEach(b => { if (b.dataset.fav === now) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); }

  // 찾기 화면을 다시 그리되, 방금 누른 버튼이 손가락 밑에서 움직이지 않게 스크롤을 맞추고 초점을 돌려준다
  function redraw(paint, sel) {
    const out = document.getElementById("qfOut"), was = out.scrollTop, a = document.activeElement, y = a && out.contains(a) ? a.getBoundingClientRect().top : null; paint(); out.scrollTop = was;
    const b = out.querySelector(sel); if (!b) return; if (y != null) out.scrollTop += b.getBoundingClientRect().top - y; b.focus({ preventScroll: true });
  }
  function flip(id, paint, sel) { const r = favToggle(L, id); msg = r.full ? "즐겨찾기는 " + FAV_MAX + "개까지입니다. 하나를 뺀 뒤 넣어 주세요." : ""; if (!r.full) { L = r.list; save(); drawBar(); } redraw(paint, sel); if (r.full) window.qfTell(msg); }
  const q = (k, id) => "[data-" + k + "=" + JSON.stringify(id) + "]";
  window.favPick = v => { pick = !!v; msg = ""; };
  // 찾은 줄 오른쪽의 별
  window.favStar = (li, id, paint) => { const on = L.includes(id), b = mk(li, "button", on ? "★" : "☆", "fvstar"); b.dataset.fvstar = id; b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", label(id).full + " 즐겨찾기"); b.addEventListener("click", () => flip(id, paint, q("fvstar", id))); };
  // 기능 목록의 버튼: 고르는 중이면 가지 않고 별만 켜고 끈다. 처리했으면 true
  window.favChip = (b, id, paint) => { if (!pick) return false; b.dataset.fvchip = id; b.setAttribute("aria-pressed", String(L.includes(id))); b.addEventListener("click", () => flip(id, paint, q("fvchip", id))); return true; };
  // 찾기 화면 맨 위(아무것도 안 적었을 때)
  window.favPanel = (out, paint, syms) => {
    const h = mk(out, "div", null, "fvhead"); mk(h, "h2", "즐겨찾기" + (L.length ? " · " + L.length + "개" : "")); const t = mk(h, "button", pick ? "다 골랐어요" : L.length ? "고치기" : "고르기", "wbtn" + (pick ? " on" : "")); t.dataset.fvmode = "1"; t.addEventListener("click", () => { pick = !pick; msg = ""; paint(); const x = out.querySelector("[data-fvmode]"); if (x) x.focus({ preventScroll: true }); });
    if (msg) mk(out, "p", msg, "fvwarn"); if (!canSave) mk(out, "p", "이 기기에 저장하지 못해 화면을 닫으면 사라집니다.", "fvwarn");
    if (!pick) { if (!L.length) mk(out, "p", "“고르기”를 누르거나, 찾은 줄의 ☆ 를 누르면 모든 탭 위에 버튼으로 나옵니다. “MU 낙폭”처럼 찾아 ☆ 를 누르면 종목까지 함께 담깁니다."); else { const d = mk(out, "div", null, "qfmap"); L.forEach(id => mk(d, "button", label(id).short, "wbtn").addEventListener("click", () => window.qfGo(id))); } return; }
    mk(out, "p", L.length ? "아래에서 누르면 담기고, 다시 누르면 빠집니다. 이 기기에만 저장됩니다." : "아래에서 자주 보는 종목과 칸을 눌러 주세요(" + FAV_MAX + "개까지). 이 기기에만 저장됩니다.");
    if (L.length) { const ul = mk(out, "ul"); L.forEach((id, i) => { const n = label(id), li = mk(ul, "li", null, "fvrow"); mk(li, "span", n.full);
      [["▲", -1, "앞으로"], ["▼", 1, "뒤로"]].forEach(([s, d, w]) => { const b = mk(li, "button", s, "wbtn"), k = id + "|" + d; b.dataset.fvmv = k; b.disabled = i + d < 0 || i + d >= L.length; b.setAttribute("aria-label", n.full + " " + w);
        b.addEventListener("click", () => { L = favMove(L, id, d); save(); drawBar(); const at = L.indexOf(id), end = at + d < 0 || at + d >= L.length; paint(); const x = out.querySelector(q("fvmv", end ? id + "|" + -d : k)); if (x) x.focus(); }); });
      const x = mk(li, "button", "빼기", "wbtn"); x.setAttribute("aria-label", n.full + " 빼기"); x.addEventListener("click", () => { L = L.filter(v => v !== id); msg = ""; save(); drawBar(); const was = out.scrollTop; paint(); out.scrollTop = was; const m = out.querySelector("[data-fvmode]"); if (m) m.focus({ preventScroll: true }); }); }); }
    if (syms.length) { mk(out, "h2", "종목"); const d = mk(out, "div", null, "qfmap"); syms.forEach(s => window.favChip(mk(d, "button", s, "wbtn"), "sym:" + s, paint)); }
  };
  new MutationObserver(mark).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] }); addEventListener("hashchange", () => setTimeout(mark, 0));
  const who = document.getElementById("who"); if (who) new MutationObserver(mark).observe(who, { childList: true, characterData: true, subtree: true });   // 처음 종목이 정해질 때
  // 백업 되살리기(mybackup.js)나 다른 창에서 즐겨찾기가 바뀌면 다시 읽어 그린다
  addEventListener("storage", e => { if (e.key !== KEY && e.key !== null) return; try { L = favClean(localStorage.getItem(KEY), QF_LIST); } catch (x) { return; } msg = ""; drawBar(); });
  drawBar();
})();
