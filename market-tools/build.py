#!/usr/bin/env python3
"""Claude 아티팩트 "미국 증시 차트" → 웹사이트(market-site) 동기화.
사용: python3 market-tools/build.py SRC_DIR [--paths LIST_FILE]
  SRC_DIR: 아티팩트 파일을 원래 경로대로 담은 폴더(바뀐 것만 있어도 됨)
  --paths: 아티팩트에 지금 있는 전체 경로 목록(줄마다 하나). 주면 아티팩트에서 사라진 파일을 사이트에서도 지운다.
사이트 전용 파일(standalone.js, sw.js, manifest.webmanifest, icon-*.png)은 건드리지 않고 다시 만든다/유지한다.
"""
import os, sys, shutil, json, hashlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "market-site")
SKIP = {"data/updates.md", "data/rules.md", "data/locks.json"}
OWN = {"standalone.js", "sw.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", ".artifact.json"}
HEAD = '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#0E1A2E"><link rel="apple-touch-icon" href="icon-192.png"><script src="standalone.js"></script>'
SWREG = '<script>if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));</script>'
sha = lambda b: hashlib.sha256(b).hexdigest()

def inject(h):
    if "standalone.js" in h: return h
    i = h.find("<script"); assert i > 0, "index.html 에 <script 가 없음"
    h = h[:i] + HEAD + h[i:]
    k = h.rfind("</body>")
    return h[:k] + SWREG + h[k:] if k >= 0 else h + SWREG

def main():
    src = sys.argv[1]; paths = None
    if "--paths" in sys.argv: paths = [l.strip() for l in open(sys.argv[sys.argv.index("--paths") + 1]) if l.strip()]
    man_f = os.path.join(SITE, ".artifact.json")
    man = json.load(open(man_f)) if os.path.exists(man_f) else {}
    changed = []
    for r, _, fs in os.walk(src):
        for f in fs:
            p = os.path.relpath(os.path.join(r, f), src).replace(os.sep, "/")
            if p in SKIP or p in OWN or p.startswith("market-"): continue
            b = open(os.path.join(r, f), "rb").read()
            man[p] = sha(b)
            if p == "index.html": b = inject(b.decode("utf-8")).encode("utf-8")
            d = os.path.join(SITE, p); os.makedirs(os.path.dirname(d), exist_ok=True)
            if not os.path.exists(d) or open(d, "rb").read() != b: open(d, "wb").write(b); changed.append(p)
    removed = []
    if paths is not None:
        keep = set(paths)
        for r, _, fs in os.walk(SITE):
            for f in fs:
                p = os.path.relpath(os.path.join(r, f), SITE).replace(os.sep, "/")
                if p in OWN or p in keep or p in SKIP: continue
                os.remove(os.path.join(r, f)); man.pop(p, None); removed.append(p)
    # 문법 검사용 목록과 sw.js
    files = sorted(os.path.relpath(os.path.join(r, f), SITE).replace(os.sep, "/") for r, _, fs in os.walk(SITE) for f in fs if f != "sw.js" and f != ".artifact.json")
    ver = sha(b"".join(open(os.path.join(SITE, f), "rb").read() for f in files))[:10]
    shell = ["./"] + [f for f in files if f.endswith((".js", ".html", ".png", ".webmanifest"))]
    sw = ('const V="v-%s", SHELL=%s;\n' % (ver, json.dumps(shell)) +
"""self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  if(u.pathname.includes("/data/")){e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c));}return res;}).catch(()=>caches.match(r,{ignoreSearch:true})));return;}
  e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(V).then(x=>x.put(r,c));}return res;}).catch(()=>caches.match(r,{ignoreSearch:true})));
});
""")
    open(os.path.join(SITE, "sw.js"), "w").write(sw)
    json.dump(man, open(man_f, "w"), indent=0, sort_keys=True)
    # index.html 이 부르는 js 가 다 있는지
    import re
    h = open(os.path.join(SITE, "index.html"), encoding="utf-8").read()
    missing = [s for s in re.findall(r'<script src="([^"]+)"', h) if not os.path.exists(os.path.join(SITE, s))]
    print(json.dumps({"changed": len(changed), "removed": removed, "version": ver, "missing_scripts": missing}, ensure_ascii=False))
    if missing: sys.exit(2)
main()
