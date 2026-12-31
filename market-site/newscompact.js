// newscompact.js — 뉴스 탭 "넓게 · 촘촘하게" 보기 (2026-12-23, 개발 작업).
// 기사 한 건이 휴대폰에서 190px 쯤이라 20건을 훑으려면 화면을 다섯 번 넘게 내려야 했다. "촘촘하게"는 기사마다 제목(두 줄까지)과 매체·시각·종목 한 줄만 보인다.
// 줄 오른쪽 ▾ 를 누르면 그 기사만 영어 원문 제목·요약·차트 버튼까지 다 보인다. 내용은 지우지 않고 가리기만 한다(순서·거르기도 그대로).
// news.js 가 #newsBody 를 다시 그릴 때마다(거르기·더 보기·2분마다 실시간 피드) MutationObserver 로 다시 붙인다 — news.js 는 고치지 않는다.
// 고른 보기는 localStorage "news-view"("tight" | "wide")에만 남는다. 처음은 "넓게"(예전 모습). 글자는 textContent 로만 넣는다.
const NCP_KEY = "news-view";
// 저장된 글자 → 보기. 모르는 값은 "wide"
function ncpView(raw) { return raw === "tight" ? "tight" : "wide"; }
// 종목 이름표 글자들("MU 차트", "NVDA 차트", "SPY") → 한 줄 "MU · NVDA · SPY". 셋을 넘으면 "외 N"
function ncpTicks(texts) {
  const s = (Array.isArray(texts) ? texts : []).map(t => String(t || "").replace(/\s*(차트|정보)$/, "").trim()).filter(Boolean);   // 2026-12-31 22:50: 뉴스 카드 "○○ 정보" 단추도 티커만
  return s.length > 3 ? s.slice(0, 3).join(" · ") + " 외 " + (s.length - 3) : s.join(" · ");
}
if (typeof module !== "undefined") module.exports = { ncpView, ncpTicks };

if (typeof document !== "undefined") (function () {
  const box = document.getElementById("newsBody"); if (!box) return;
  const css = document.createElement("style"); css.id = "newsCompactStyle";
  css.textContent = [
    "#ncpBar{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:12.5px;color:var(--muted)}",
    "#ncpBar button{min-height:40px}",
    "#newsBody .ncpgo,#newsBody .ncptk{display:none}",
    "html body #newsBody.ncp .nlist{gap:6px}",
    "html body #newsBody.ncp .nitem{position:relative;padding:8px 52px 8px 12px;gap:2px}",
    "html body #newsBody.ncp .ncpgo{display:flex;align-items:center;justify-content:center;position:absolute;top:4px;right:4px;width:44px;height:44px;padding:0;border:0;background:none;color:var(--soft);font-size:16px;cursor:pointer}",
    "html body #newsBody.ncp .ncpgo:focus-visible{outline:2px solid var(--ma20);outline-offset:-2px;border-radius:8px}",
    // 접힌 기사만: 제목 두 줄까지, 나머지는 가림
    "html body #newsBody.ncp .nitem:not(.open) .ntitle{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;padding:0;margin:0;font-size:14px;line-height:1.4}",
    "html body #newsBody.ncp .nitem:not(.open) .nko,html body #newsBody.ncp .nitem:not(.open) .nsum,html body #newsBody.ncp .nitem:not(.open) .ntick,html body #newsBody.ncp .nitem:not(.open) .nout{display:none}",
    "html body #newsBody.ncp .nitem:not(.open) .ncptk{display:inline;color:var(--soft)}"
  ].join("\n");
  document.head.appendChild(css);

  let view = "wide"; try { view = ncpView(localStorage.getItem(NCP_KEY)); } catch (e) { /* 저장소를 못 쓰면 넓게 */ }
  const open = new Set();   // 펼친 기사(주소, 없으면 제목). 다시 그려도 펼친 채로 두려고 기억한다. 저장하지 않는다
  const keyOf = li => { const t = li.querySelector(".ntitle"); return t ? t.getAttribute("href") || t.textContent : ""; };

  function setRow(li, go) {
    const on = open.has(keyOf(li)), t = li.querySelector(".ntitle");
    li.classList.toggle("open", on); go.textContent = on ? "▴" : "▾"; go.setAttribute("aria-expanded", String(on));
    go.setAttribute("aria-label", (t ? t.textContent + " — " : "") + (on ? "줄이기" : "자세히 보기"));
  }
  function paint() {
    box.classList.toggle("ncp", view === "tight");
    const chips = box.querySelector(".nchips"); if (!chips) return;   // 불러오는 중 · 읽기 실패에는 줄이 없다
    let bar = document.getElementById("ncpBar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "ncpBar"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "뉴스 보기 방식");
      const s = document.createElement("span"); s.textContent = "보기"; bar.appendChild(s);
      [["wide", "넓게"], ["tight", "촘촘하게"]].forEach(([k, w]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.ncp = k; b.textContent = w; bar.appendChild(b); });
      chips.after(bar);
    }
    bar.querySelectorAll("button").forEach(b => { const on = b.dataset.ncp === view; b.className = "tog" + (on ? " on" : ""); b.setAttribute("aria-pressed", String(on)); });
    box.querySelectorAll(".nitem").forEach(li => {
      let go = li.querySelector(".ncpgo");
      if (!go) {
        go = document.createElement("button"); go.type = "button"; go.className = "ncpgo"; li.appendChild(go);
        const meta = li.querySelector(".nmeta"), tk = ncpTicks([...li.querySelectorAll(".ntick")].map(x => x.textContent));
        if (meta && tk) { const s = document.createElement("span"); s.className = "ncptk"; s.textContent = tk; meta.appendChild(s); }
      }
      setRow(li, go);
    });
  }
  box.addEventListener("click", e => {
    const v = e.target.closest("button[data-ncp]");
    if (v) { view = ncpView(v.dataset.ncp); try { localStorage.setItem(NCP_KEY, view); } catch (x) { /* 이번에만 */ } paint(); return; }
    const go = e.target.closest(".ncpgo");
    if (go) { const li = go.closest(".nitem"), k = keyOf(li); if (open.has(k)) open.delete(k); else open.add(k); setRow(li, go); }
  });
  new MutationObserver(paint).observe(box, { childList: true });   // 자식만 본다: 줄 안쪽을 고치는 것은 다시 부르지 않고, #ncpBar 를 넣은 한 번은 바뀔 것이 없어 거기서 멈춘다
  paint();
})();
