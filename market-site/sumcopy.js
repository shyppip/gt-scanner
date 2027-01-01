// sumcopy.js — 기업 · ETF 정보(시장 탐색 "종목 정보") 의 "한눈 요약" 상자마다 "이 요약 글로 복사" 단추 (2027-01-01 23:31 개발 작업, 목록 9 사용성 · 로드맵 J).
// 까닭: 기업 정보 화면에는 한눈 요약 상자가 여섯 종류(저장된 시세 · 재무 · 같은 산업 · 섹터 · 이 종목을 담은 ETF · ETF · 같은 종류 ETF) 있지만,
//       그 숫자를 메모 · 블로그 · 쓰레드 글에 옮기려면 손으로 베껴야 했다(재무 표 내보내기 coexport.js 는 분기 · 연간 표만 내보냄).
// 하는 일: #xCoView 안의 div.finsum 상자마다 목록(ul) 바로 뒤에 div.sumcp(단추 button.sumcpbtn + 알림 span.sumcpsay)를 넣는다.
//   누르면 그 상자의 줄(li 의 .finsumk 이름 · .finsumv 값)을 화면 글자 그대로 모아 글로 만들어 복사한다. 접혀서 안 보이는 줄(li.coprx)도 모두 넣는다.
//   <br> 은 " / ", 작은 글(small)은 괄호 "( … )" 로 바꾼다. 상자 아래 설명 줄(p.foot, 출처 · 셈 방법)과 복사 시각(KST) · 투자 안내 문구를 끝에 붙인다.
//   새 계산 · 저장 · 외부 호출 없음(화면에 이미 있는 글자만 모음). 평가 · 전망 · 추천 아님.
// 화면에 붙이는 법: company.js 가 #xCoView 를 innerHTML 로 다시 그릴 때마다(MutationObserver, subtree) 단추가 없는 상자에만 넣는다.
//   단추는 상자 안에 있어 cowide.js(넓은 화면 두 단)가 상자를 옮겨도 따라간다. h2 · h3 · p.foot 를 만들지 않아 cosub · cohelp · ui.js "자세히 ▾" 에 영향 없음.
//   sumCopyBuild 는 node 로 테스트할 수 있다(DOM 없이 줄 배열만 받음).
// 2027-01-01 23:51: 복사 줄에 "한눈 요약 모두 복사"(sumCopyAllBuild — 상자 여러 개를 한 글로) 추가. 아래 ── 메모.
// 2027-01-02 00:10: 복사 줄에 "앱으로 보내기"(휴대폰 공유 창 navigator.share — 쓰레드 · 메모 · 메신저로 바로) 추가. 아래 ── 메모.
const SUMCP_FOOT = "본 데이터는 실시간이 아닐 수 있으며, 투자 판단을 위한 매수·매도 추천이 아닙니다.";
// ms → "YYYY-MM-DD HH:MM KST"
function sumCopyKst(ms) {
  const n = Number(ms); if (ms == null || !Number.isFinite(n)) return "";
  const d = new Date(n + 9 * 3600 * 1000);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 16).replace("T", " ") + " KST";
}
// o = {sym, title, lines:[{k, v}], foot, now(ms)} → 복사할 글(줄이 하나도 없으면 "")
function sumCopyBuild(o) {
  const clean = t => String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  const L = (o && Array.isArray(o.lines) ? o.lines : []).map(x => ({ k: clean(x && x.k), v: clean(x && x.v) })).filter(x => x.k || x.v);
  if (!L.length) return "";
  const head = "[" + [clean(o.sym), clean(o.title) || "한눈 요약"].filter(Boolean).join(" · ") + "]";
  const out = [head].concat(L.map(x => "- " + (x.k && x.v ? x.k + ": " + x.v : x.k || x.v)));
  const foot = clean(o.foot);
  if (foot) out.push("", "설명: " + foot);
  const t = sumCopyKst(o.now);
  out.push("", "복사 시각: " + (t || "모름") + " · 기업 정보 화면에 보이던 값 그대로(저장된 자료 기준)", SUMCP_FOOT);
  return out.join("\n");
}
// 값 칸(.finsumv) 하나 → 글자. <br> → " / ", small → " (…)", 단추는 뺌
function sumCopyCell(el) {
  if (!el) return "";
  const c = el.cloneNode(true);
  c.querySelectorAll("button").forEach(b => b.remove());
  c.querySelectorAll("br").forEach(b => b.replaceWith(" / "));
  c.querySelectorAll("small").forEach(s => { const t = s.textContent.replace(/\s+/g, " ").trim(); s.replaceWith(t ? " (" + t + ")" : ""); });
  return c.textContent;
}
// 상자(div.finsum) → sumCopyBuild 입력
function sumCopyOf(box) {
  const sym = typeof CO !== "undefined" && CO && CO.sym ? CO.sym : "";
  const lines = Array.from(box.querySelectorAll(":scope > ul > li")).map(li => ({ k: sumCopyCell(li.querySelector(".finsumk")), v: sumCopyCell(li.querySelector(".finsumv")) }));
  const foot = box.querySelector(":scope > p.foot");
  return { sym, title: box.getAttribute("aria-label") || "한눈 요약", lines, foot: foot ? foot.textContent : "", now: Date.now() };
}
// ── 한눈 요약 모두 복사 (2027-01-01 23:51 개발 작업, 목록 9 사용성 · 로드맵 J — 23:31 회차가 남긴 일) ──
// 까닭: 상자마다 따로 복사하면 기업 정보 한 종목을 글로 옮길 때 단추를 여섯 번 눌러 붙여 넣어야 했다.
// 하는 일: 각 상자의 복사 줄(div.sumcp)에 두 번째 단추 button.sumcpall "한눈 요약 모두 복사"를 둔다(화면에 한눈 요약 상자가 2개 이상일 때만 보임).
//   누르면 #xCoView 안 모든 div.finsum 을 화면 순서대로 sumCopyOf 로 모아 sumCopyAllBuild 로 한 글을 만든다 —
//   머리 "[티커 · 한눈 요약 N개 모음]", 상자마다 "■ 상자 이름" + "- 이름: 값" 줄 + "설명: 출처 · 셈 방법", 끝에 복사 시각 · 투자 안내 문구 한 번.
//   줄이 없는 상자는 뺀다. 새 계산 · 저장 · 외부 호출 없음(화면에 이미 있는 글자만). 평가 · 전망 · 추천 아님.
// list = [sumCopyOf 결과, …], now = ms → 복사할 글(줄 있는 상자가 하나도 없으면 "")
function sumCopyAllBuild(list, now) {
  const clean = t => String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  const boxes = (Array.isArray(list) ? list : []).map(o => ({
    sym: clean(o && o.sym), title: clean(o && o.title) || "한눈 요약", foot: clean(o && o.foot),
    lines: (o && Array.isArray(o.lines) ? o.lines : []).map(x => ({ k: clean(x && x.k), v: clean(x && x.v) })).filter(x => x.k || x.v)
  })).filter(b => b.lines.length);
  if (!boxes.length) return "";
  const sym = (boxes.find(b => b.sym) || {}).sym || "";
  const out = ["[" + [sym, "한눈 요약 " + boxes.length + "개 모음"].filter(Boolean).join(" · ") + "]"];
  boxes.forEach(b => {
    out.push("", "■ " + b.title);
    b.lines.forEach(x => out.push("- " + (x.k && x.v ? x.k + ": " + x.v : x.k || x.v)));
    if (b.foot) out.push("설명: " + b.foot);
  });
  const t = sumCopyKst(now);
  out.push("", "복사 시각: " + (t || "모름") + " · 기업 정보 화면에 보이던 값 그대로(저장된 자료 기준)", SUMCP_FOOT);
  return out.join("\n");
}
// ── 앱으로 보내기 (2027-01-02 00:10 개발 작업, 목록 9 사용성 · 로드맵 J) ──
// 까닭: Android 휴대폰에서 복사 → 다른 앱 열기 → 붙여 넣기 세 단계를 거쳐야 했다. 휴대폰 공유 창(쓰레드 · 메모 · 메신저 · 메일 고르기)으로 바로 보낸다.
// 하는 일: 복사 줄에 세 번째 단추 button.sumcpshare "앱으로 보내기". 브라우저에 공유 기능(navigator.share)이 없으면 #xCoView 에 클래스 sumcpnoshare → 숨김.
//   보내는 글: 화면에 한눈 요약 상자가 2개 이상이면 "모두 복사"와 같은 글(sumCopyAllBuild), 1개면 "이 요약 글로 복사"와 같은 글(sumCopyBuild).
//   공유 창을 닫으면(AbortError) "보내기 취소"만 알림. 그 밖의 실패(아티팩트 화면처럼 공유가 막힌 곳 · NotAllowedError 등)는 같은 글을 대신 복사한다.
//   새 계산 · 저장 · 외부 호출 없음(글은 휴대폰이 고른 앱으로만 감). 평가 · 전망 · 추천 아님.
// err(없으면 성공) → "ok" | "cancel" | "copy"
function sumShareOutcome(err) {
  if (err == null) return "ok";
  const n = typeof err === "string" ? err : err && err.name;
  return n === "AbortError" ? "cancel" : "copy";
}
// 공유 창 제목: "NVDA 한눈 요약" / 티커 없으면 "한눈 요약"
function sumShareTitle(sym, n) {
  const s = String(sym == null ? "" : sym).replace(/\s+/g, " ").trim();
  return (s ? s + " " : "") + (Number(n) >= 2 ? "한눈 요약 " + Number(n) + "개" : "한눈 요약");
}
if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { SUMCP_FOOT, sumCopyKst, sumCopyBuild, sumCopyAllBuild, sumShareOutcome, sumShareTitle });

(function sumCopyInit() {
  if (typeof document === "undefined") return;
  const view = document.getElementById("xCoView"); if (!view) return;
  const st = document.createElement("style");
  st.textContent = ".finsum .sumcp{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0 0}"
    + ".finsum .sumcp button.sumcpbtn{font:inherit;font-size:12.5px;color:var(--text);background:none;border:1px solid var(--line);border-radius:10px;padding:6px 12px;min-height:36px;cursor:pointer}"
    + ".finsum .sumcp .sumcpsay{font-size:12.5px;color:var(--soft);flex:1 1 160px;min-width:0}.finsum .sumcp .sumcpsay.ok{color:var(--up)}.finsum .sumcp .sumcpsay.warn{color:var(--ma5)}"
    + ".finsum .sumcp button.sumcpall{font:inherit;font-size:12.5px;color:var(--soft);background:none;border:1px dashed var(--line);border-radius:10px;padding:6px 12px;min-height:36px;cursor:pointer}"
    + "#xCoView.sumcp1 .finsum .sumcp button.sumcpall{display:none}"
    + ".finsum .sumcp button.sumcpshare{font:inherit;font-size:12.5px;color:var(--text);background:none;border:1px solid var(--line);border-radius:10px;padding:6px 12px;min-height:36px;cursor:pointer}"
    + "#xCoView.sumcpnoshare .finsum .sumcp button.sumcpshare{display:none}"
    + ".finsum .sumcp textarea{display:block;width:100%;box-sizing:border-box;min-height:120px;font:inherit;font-size:12px;white-space:pre-wrap;margin-top:4px}";
  document.head.appendChild(st);
  function place() {
    view.querySelectorAll("div.finsum").forEach(box => {
      if (box.querySelector(":scope > .sumcp")) return;
      const ul = box.querySelector(":scope > ul"); if (!ul) return;
      const w = document.createElement("div"); w.className = "sumcp";
      const b = document.createElement("button"); b.type = "button"; b.className = "sumcpbtn"; b.textContent = "이 요약 글로 복사";
      b.setAttribute("aria-label", (box.getAttribute("aria-label") || "한눈 요약") + " 글로 복사");
      const say = document.createElement("span"); say.className = "sumcpsay"; say.setAttribute("role", "status");
      const all = document.createElement("button"); all.type = "button"; all.className = "sumcpall"; all.textContent = "한눈 요약 모두 복사";   // 23:51
      all.setAttribute("aria-label", "이 화면의 한눈 요약 상자 모두 한 글로 복사");
      const sh = document.createElement("button"); sh.type = "button"; sh.className = "sumcpshare"; sh.textContent = "앱으로 보내기";   // 01-02 00:10
      sh.setAttribute("aria-label", "한눈 요약 글을 휴대폰 공유 창으로 다른 앱에 보내기");
      w.append(b, all, sh, say);
      // 저장된 시세 요약의 "더 보기" 단추(button.coprmore)가 있으면 그 뒤에 둔다
      const more = box.querySelector(":scope > button.coprmore");
      (more || ul).after(w);
    });
    // 상자가 1개뿐이면 "모두 복사"는 숨김(같은 글이라 헷갈림)
    const n = view.querySelectorAll("div.finsum").length;
    if (view.classList.contains("sumcp1") !== (n < 2)) view.classList.toggle("sumcp1", n < 2);
    // 공유 기능이 없는 브라우저(대개 PC)에서는 "앱으로 보내기" 숨김
    const noShare = typeof navigator === "undefined" || typeof navigator.share !== "function";
    if (view.classList.contains("sumcpnoshare") !== noShare) view.classList.toggle("sumcpnoshare", noShare);
  }
  // 글 t 를 복사(막히면 w 안에 글상자) → 성공 여부
  async function give(w, t) {
    const old = w.querySelector("textarea"); if (old) old.remove();
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (err) { ok = false; }
    if (!ok) {
      const ta = document.createElement("textarea"); ta.readOnly = true; ta.value = t; ta.setAttribute("aria-label", "복사할 글");
      w.appendChild(ta);
      try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (err) { ok = false; }
      if (ok) ta.remove();
    }
    return ok;
  }
  view.addEventListener("click", async e => {
    const b = e.target.closest("button.sumcpall"); if (!b) return;
    const w = b.parentElement, say = w && w.querySelector(".sumcpsay"); if (!say) return;
    const boxes = Array.from(view.querySelectorAll("div.finsum"));
    let t = ""; try { t = sumCopyAllBuild(boxes.map(sumCopyOf), Date.now()); } catch (err) { t = ""; }
    if (!t) { const old = w.querySelector("textarea"); if (old) old.remove(); say.textContent = "복사할 줄이 없습니다."; say.className = "sumcpsay warn"; return; }
    const ok = await give(w, t);
    const nb = boxes.filter(x => x.querySelector(":scope > ul > li")).length;
    say.textContent = ok ? "한눈 요약 " + nb + "개를 한 글로 복사했습니다." : "자동 복사가 막혔습니다. 아래 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
    say.className = "sumcpsay " + (ok ? "ok" : "warn");
  });
  // 앱으로 보내기(01-02 00:10): 공유 창 → 닫으면 취소 알림, 막히면 같은 글을 복사
  view.addEventListener("click", async e => {
    const b = e.target.closest("button.sumcpshare"); if (!b) return;
    const box = b.closest("div.finsum"), w = b.parentElement, say = w && w.querySelector(".sumcpsay"); if (!box || !say) return;
    const boxes = Array.from(view.querySelectorAll("div.finsum")), nb = boxes.filter(x => x.querySelector(":scope > ul > li")).length;
    let t = "", one = null;
    try { if (boxes.length >= 2) t = sumCopyAllBuild(boxes.map(sumCopyOf), Date.now()); else { one = sumCopyOf(box); t = sumCopyBuild(one); } } catch (err) { t = ""; }
    const old = w.querySelector("textarea"); if (old) old.remove();
    if (!t) { say.textContent = "보낼 줄이 없습니다."; say.className = "sumcpsay warn"; return; }
    const sym = typeof CO !== "undefined" && CO && CO.sym ? CO.sym : "";
    let err = null;
    try { if (typeof navigator.share !== "function") throw new Error("no share"); await navigator.share({ title: sumShareTitle(sym, boxes.length >= 2 ? nb : 1), text: t }); } catch (x) { err = x || new Error("share failed"); }
    const r = sumShareOutcome(err);
    if (r === "ok") { say.textContent = "공유 창으로 보냈습니다(고른 앱에서 확인해 주세요)."; say.className = "sumcpsay ok"; return; }
    if (r === "cancel") { say.textContent = "보내기를 취소했습니다."; say.className = "sumcpsay"; return; }
    const ok = await give(w, t);
    say.textContent = ok ? "이 화면에서는 앱으로 보내기가 막혀 대신 복사했습니다. 붙여 넣으면 됩니다." : "앱으로 보내기와 자동 복사가 모두 막혔습니다. 아래 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
    say.className = "sumcpsay " + (ok ? "ok" : "warn");
  });
  view.addEventListener("click", async e => {
    const b = e.target.closest("button.sumcpbtn"); if (!b) return;
    const box = b.closest("div.finsum"), w = b.parentElement, say = w.querySelector(".sumcpsay"); if (!box || !say) return;
    let t = ""; try { t = sumCopyBuild(sumCopyOf(box)); } catch (err) { t = ""; }
    const old = w.querySelector("textarea"); if (old) old.remove();
    if (!t) { say.textContent = "복사할 줄이 없습니다."; say.className = "sumcpsay warn"; return; }
    let ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (err) { ok = false; }
    if (!ok) {
      const ta = document.createElement("textarea"); ta.readOnly = true; ta.value = t; ta.setAttribute("aria-label", "복사할 글");
      w.appendChild(ta);
      try { ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, t.length); ok = !!document.execCommand("copy"); } catch (err) { ok = false; }
      if (ok) ta.remove();
    }
    const n = box.querySelectorAll(":scope > ul > li").length;
    say.textContent = ok ? "복사했습니다(" + n + "줄). 붙여 넣으면 됩니다." : "자동 복사가 막혔습니다. 아래 글상자를 길게 눌러 ‘전체 선택 → 복사’ 해 주세요.";
    say.className = "sumcpsay " + (ok ? "ok" : "warn");
  });
  let busy = false;
  const mo = new MutationObserver(() => { if (busy) return; busy = true; try { place(); } catch (e) { /* 복사 단추만 빠짐 */ } busy = false; mo.takeRecords(); });
  mo.observe(view, { childList: true, subtree: true });
  try { place(); } catch (e) { /* 처음에는 화면이 비어 있음 */ }
})();
