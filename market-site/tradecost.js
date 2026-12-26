// tradecost.js — 차트 탭 "사고팔 때 드는 비용" 칸 (2026-12-23 개발 작업).
// 살 때·팔 때 수수료율, 환전할 때 떼는 비율, 한 번에 넣는 돈을 적으면: 사고팔아 본전이 되려면 주가가 몇 % 올라야 하는지, 그 비용이 몇 원인지,
// 이 종목의 평소 하루 등락과 견주면 어느 정도인지, 여러 번 되풀이하면 얼마가 쌓이는지를 셈한다.
// 셈: 살 때 1원 → 1 ÷ ((1+환전)(1+매수 수수료)) 어치 주식, 팔 때 × (1−매도 수수료)(1−환전). 본전 등락 = (1+환전)(1+매수) ÷ ((1−매도)(1−환전)) − 1 (환율은 그대로라고 놓음).
// 수수료율은 증권사·이벤트마다 달라 미리 넣어 두지 않는다(지어낸 값을 보이지 않기 위함). 사용자가 적은 값으로만 셈한다. 매매를 권하거나 말리는 글은 넣지 않는다(고정 규칙 1-6).
// 적은 값은 이 기기(localStorage "trade-cost-v1")에만 남는다 — 종목과 상관없이 하나. mybackup.js BAK_PICKS 가 글자 그대로 백업하므로 80자를 넘기지 않는다(칸마다 8자까지).
// 커넥터는 부르지 않는다. 글자는 textContent 로만 넣는다. daycal.js 다음에 불러온다(chartDcl 아래에 놓임). tcfNum·tcfClean·tcfCalc·tcfRepeat·tcfDays 는 node 로 테스트할 수 있다.
const TCF_KEY = "trade-cost-v1", TCF_F = ["b", "f", "s", "a"], TCF_MOVES = [-5, 0, 1, 3, 5, 10], TCF_TIMES = [1, 4, 12, 50];
// 적은 글자 → 0 이상 max 이하의 수, 비었으면 null, 못 읽으면 NaN ("0.25%" · "1,000" 도 읽는다)
function tcfNum(t, max) { const s = String(t == null ? "" : t).replace(/[%,\s]/g, ""); if (!s) return null; return /^(\d+\.?\d*|\.\d+)$/.test(s) && +s <= max ? +s : NaN; }
function tcfClean(text) { let j = null; const o = {}; try { j = JSON.parse(text); } catch (e) { return o; } if (!j || typeof j !== "object" || Array.isArray(j)) return o; TCF_F.forEach(k => { if (typeof j[k] === "string" && /^[\d.,%\s]{1,8}$/.test(j[k])) o[k] = j[k]; }); return o; }
// b·f·s = 매수 수수료·매도 수수료·환전 비율(%, 환전은 한 번에). keep(m) = 주가가 m% 움직인 뒤 다 바꿔 받는 돈 ÷ 넣은 돈
function tcfCalc(b, f, s) {
  if (![b, f, s].every(v => typeof v === "number" && isFinite(v) && v >= 0 && v < 100)) return null;
  const fee = (1 + b / 100) / (1 - f / 100), fx = (1 + s / 100) / (1 - s / 100), all = fee * fx;
  return { fee, fx, all, need: (all - 1) * 100, needUsd: (fee - 1) * 100, keep: m => (1 + m / 100) / all };
}
// 주가·환율이 그대로일 때 n 번 사고팔면 사라지는 몫(0~1): each = 매번 원화로 되돌림, usd = 환전은 처음과 끝에만
function tcfRepeat(C, n) { return { each: 1 - Math.pow(C.all, -n), usd: 1 - Math.pow(C.fee, -n) / C.fx }; }
// 저장된 확정 일봉의 최근 252거래일 하루 등락: 크기의 가운데 값과, 크기가 need% 보다 작았던 날 수. 20일 미만이면 null
function tcfDays(rows, need) {
  const R = (Array.isArray(rows) ? rows : []).filter(x => x && !x.live && x.c > 0).slice(-253), A = []; for (let i = 1; i < R.length; i++) A.push(Math.abs(R[i].c / R[i - 1].c - 1) * 100);
  if (A.length < 20) return null; const s = A.slice().sort((a, b) => a - b), m = s.length >> 1;
  return { n: A.length, med: s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2, small: A.filter(v => v < need).length, from: R[1].d, to: R[R.length - 1].d };
}
if (typeof module !== "undefined") module.exports = { TCF_KEY, tcfNum, tcfClean, tcfCalc, tcfRepeat, tcfDays };

if (typeof document !== "undefined" && typeof window !== "undefined") (function () {
  let V = {}, saveOk = true, shown = "", seen = null; try { V = tcfClean(localStorage.getItem(TCF_KEY)); } catch (e) { saveOk = false; }
  const save = () => { try { if (Object.keys(V).length) localStorage.setItem(TCF_KEY, JSON.stringify(V)); else localStorage.removeItem(TCF_KEY); saveOk = true; } catch (e) { saveOk = false; } };
  // 읽을 수 없는 글자는 칸에 되살리지 않으므로 저장값에서도 지운다(다른 카드가 "비율을 확인해 주세요"로 남지 않게)
  try { const t = localStorage.getItem(TCF_KEY); if (t != null && Object.keys(JSON.parse(t) || {}).some(k => V[k] === undefined)) save(); } catch (e) { /* 그대로 둔다 */ }
  const add = (to, tag, text, c) => { const x = document.createElement(tag); if (c) x.className = c; if (text != null) x.textContent = text; to.appendChild(x); return x; };
  const F = [["b", "살 때 수수료 (%)", "예: 0.25", 10], ["f", "팔 때 수수료 (%)", "예: 0.25", 10], ["s", "환전할 때 떼는 비율 (%)", "예: 0.1", 10], ["a", "한 번에 넣는 돈 (만 원)", "비우면 100", 1e7]];
  const NAME = { b: "살 때 수수료", f: "팔 때 수수료", s: "환전 비율", a: "넣는 돈" };
  const pc = v => (v > 0 && v < 0.01 ? "0.01% 미만" : v.toFixed(2) + "%"), won = v => Math.round(Math.abs(v)).toLocaleString("en-US") + "원", gain = v => (Math.round(v) === 0 ? "0원" : (v < 0 ? "\u2212" : "+") + won(v)), tone = v => (Math.round(v) === 0 ? "" : v < 0 ? "down" : "up");
  const table = (to, label, heads) => { const t = add(to, "table"); t.setAttribute("aria-label", label); const r = add(add(t, "thead"), "tr"); heads.forEach(h => { add(r, "th", h).scope = "col"; }); return add(t, "tbody"); };
  const line = (tb, head, cells) => { const r = add(tb, "tr"); add(r, "th", head).scope = "row"; cells.forEach(([t, c, sub]) => { const d = add(r, "td", t, "num" + (c ? " " + c : "")); if (sub) add(d, "small", sub); }); };
  function make() {
    const st = document.createElement("style"), B = "#chartFee";
    st.textContent = B + "{align-items:stretch}" + B + " .tcbig{font-size:15px;color:var(--ink);font-weight:500}" + B + " .tcform{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:4px 0}" + B + " .tcform label{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:12px;color:var(--soft);min-width:0}"
      + B + " input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:8px 10px;min-height:44px;width:100%;min-width:0}" + B + " input::placeholder{color:var(--muted)}" + B + " input:focus-visible{outline:2px solid var(--ma20);outline-offset:1px}" + B + " input[aria-invalid=true]{border-color:var(--ma5)}"
      + B + " .tcout{display:flex;flex-direction:column;gap:6px}" + B + " .tch{font-size:13px;color:var(--ink);font-weight:600;margin-top:6px}" + B + " table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}" + B + " th," + B + " td{padding:7px 2px;text-align:right;border-bottom:1px solid var(--line);font-weight:500;overflow-wrap:anywhere}" + B + " thead th{font-size:12px;color:var(--soft)}" + B + " th:first-child{text-align:left;width:28%}" + B + " td small{display:block;font-size:11px;font-weight:400;color:var(--muted)}" + B + " .wbtn{align-self:flex-start}";
    document.head.appendChild(st);
    const box = document.createElement("section"); box.id = "chartFee"; box.className = "cdd"; box.setAttribute("aria-label", "사고팔 때 드는 비용");
    box.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.tcf; if (!k) return; const t = e.target.value.slice(0, 8); if (t.trim()) V[k] = t; else delete V[k]; save(); results(box); });
    box.addEventListener("click", e => { if (!e.target.closest("[data-tcfclr]")) return; V = {}; save(); fill(box); results(box); });
    return box;
  }
  const fill = box => box.querySelectorAll("input").forEach(i => { i.value = V[i.dataset.tcf] || ""; });
  // 입력칸은 종목이 바뀔 때만 새로 만든다(적는 도중 사라지지 않게). 값은 모든 종목이 같이 쓴다
  function paint() {
    if (typeof books === "undefined" || typeof state === "undefined") return;
    const after = ["chartDcl", "chartBtr", "chartRkr", "chartRtd", "chartYtd", "chartDd"].map(i => document.getElementById(i)).find(Boolean); if (!after || !after.parentNode) return;
    const box = document.getElementById("chartFee") || make(); if (after.nextElementSibling !== box) after.after(box);
    const sym = state.sym; if (!sym || !books[sym] || !books[sym].rows) { box.hidden = true; shown = ""; return; }
    box.hidden = false;
    if (shown !== sym) {
      shown = sym; box.textContent = ""; add(box, "b", "사고팔 때 드는 비용 · " + sym); add(box, "p", "", "tcbig"); const f = add(box, "div", null, "tcform");
      F.forEach(([k, label, ph]) => { const i = add(add(f, "label", label), "input"); i.type = "text"; i.inputMode = "decimal"; i.autocomplete = "off"; i.maxLength = 8; i.placeholder = ph; i.dataset.tcf = k; }); fill(box);
      add(box, "div", null, "tcout").setAttribute("aria-live", "polite"); const c = add(box, "button", "적은 값 지우기", "wbtn"); c.type = "button"; c.dataset.tcfclr = "1"; add(box, "small", "", "tcfoot"); seen = null;
    }
    if (seen !== books[sym].rows) results(box);
  }
  function results(box) {
    const rows = books[shown].rows, big = box.querySelector(".tcbig"), out = box.querySelector(".tcout"), foot = box.querySelector(".tcfoot"), v = {}, bad = []; seen = rows; out.textContent = "";
    F.forEach(([k, , , max]) => { v[k] = tcfNum(V[k], max); const no = Number.isNaN(v[k]) || (k === "a" && v[k] === 0); if (no) bad.push(NAME[k]); box.querySelector('[data-tcf="' + k + '"]').setAttribute("aria-invalid", String(no)); });
    box.querySelector("[data-tcfclr]").disabled = !Object.keys(V).length;
    foot.textContent = "적은 비율로만 셈합니다. 실제 수수료율·환율 우대는 쓰는 증권사 앱에서 확인해 적어 주세요. 환전 비율은 원→달러, 달러→원 각각 한 번에 떼는 몫입니다(환율이 1,400원일 때 1,401.4원에 사면 0.1%). 최소 수수료, 매도 때 미국 쪽에 내는 작은 비용, 세금, 배당은 따로 넣지 않았습니다. 적은 값은 "
      + (saveOk ? "이 기기에만 저장되고 모든 종목이 같이 씁니다. " : "이 기기에 저장하지 못했습니다(화면을 닫으면 사라짐). ") + "계좌와 이어지지 않으며, 셈만 할 뿐 매수·매도 추천이 아닙니다.";
    if (bad.length) { big.textContent = "숫자를 다시 확인해 주세요"; add(out, "p", bad.join(" · ") + " 칸: 비율은 0~10, 돈은 0보다 큰 숫자만 적을 수 있습니다.", "cddw"); return; }
    if (v.b == null && v.f == null && v.s == null) { big.textContent = "수수료와 환전 비용을 빼면 몇 % 올라야 본전인지 셈합니다"; add(out, "p", "쓰는 증권사의 수수료율을 적어 주세요. 비운 비율은 0%로 놓습니다."); return; }
    const C = tcfCalc(v.b || 0, v.f || 0, v.s || 0), A = (v.a || 100) * 10000, D = tcfDays(rows, C.need), lost = A * (1 - 1 / C.all);
    big.textContent = "본전이 되려면 주가가 +" + pc(C.need) + " 올라야 합니다";
    const none = F.slice(0, 3).filter(([k]) => v[k] == null).map(([k]) => NAME[k]); if (none.length) add(out, "p", none.join(" · ") + " 칸이 비어 0%로 놓았습니다.", "cddw");
    add(out, "p", Math.round(A).toLocaleString("en-US") + "원을 넣었다가 주가와 환율이 그대로일 때 팔면 약 " + won(lost) + "이 비용으로 나갑니다." + (v.s > 0 ? " 달러로 그대로 두고 환전을 빼면 본전까지 +" + pc(C.needUsd) + "입니다." : ""));
    if (D) add(out, "p", shown + "의 하루 등락 크기는 가운데 값이 " + D.med.toFixed(2) + "%라, 이 비용은 평소 하루 등락의 " + (C.need / D.med < 0.01 && C.need > 0 ? "0.01배 미만" : (C.need / D.med).toFixed(2) + "배") + "입니다. 최근 " + D.n + "거래일 가운데 " + D.small + "일은 오르든 내리든 이 비용보다 작게 움직였습니다.");
    else add(out, "p", "저장된 일봉이 20일보다 적어 평소 등락과는 견주지 못했습니다.");
    add(out, "p", "주가가 움직인 뒤 팔면 (환율은 그대로)", "tch"); let tb = table(out, "주가가 움직였을 때 비용을 빼기 전과 뒤", ["주가가", "비용 빼기 전", "비용 뺀 뒤"]);
    TCF_MOVES.forEach(m => { const g = A * m / 100, n = A * (C.keep(m) - 1); line(tb, m ? (m < 0 ? "\u2212" : "+") + Math.abs(m) + "%이면" : "그대로면", [[gain(g), tone(g)], [gain(n), tone(n)]]); });
    add(out, "p", "여러 번 되풀이하면 쌓이는 비용 (주가·환율이 그대로일 때)", "tch"); const two = v.s > 0; tb = table(out, "사고팔기를 되풀이했을 때 쌓이는 비용", two ? ["사고팔기", "매번 원화로", "달러로 두고"] : ["사고팔기", "비용", "넣은 돈의"]);
    TCF_TIMES.forEach(n => { const r = tcfRepeat(C, n); line(tb, n + "번", two ? [[won(A * r.each), "", pc(r.each * 100)], [won(A * r.usd), "", pc(r.usd * 100)]] : [[won(A * r.each)], [pc(r.each * 100)]]); });
    add(out, "p", "처음 넣은 돈에서 남은 돈을 그대로 다시 넣는다고 보고 셈했습니다." + (two ? " '달러로 두고'는 환전을 처음과 끝에 한 번씩만 한 경우입니다." : "") + (D ? " 등락 기록: 저장된 확정 일봉 " + D.from + " ~ " + D.to + "(분할 조정, 배당 미반영)." : ""));
  }
  window.paintChartFee = paint;
  addEventListener("storage", e => { if (e.key !== null && e.key !== TCF_KEY) return; try { V = tcfClean(localStorage.getItem(TCF_KEY)); } catch (x) { return; } const box = document.getElementById("chartFee"); if (box && shown && !box.hidden) { fill(box); results(box); } });
  if (typeof window.paintChartMon === "function") { const prev = window.paintChartMon; window.paintChartMon = function () { try { prev(); } finally { try { paint(); } catch (e) { /* 이 칸이 실패해도 차트는 그대로 */ } } }; }
})();
