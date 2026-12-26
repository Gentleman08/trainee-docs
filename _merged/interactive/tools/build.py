"""Build per-topic note data files from the merged markdown notes.
Usage: python3 build.py <merged_dir> <out_dir>"""
import json, os, re, sys, posixpath, subprocess
from urllib.parse import quote, unquote
from markdown_it import MarkdownIt

SRC, OUT = sys.argv[1], sys.argv[2]
tracks = json.loads(subprocess.check_output(["node", "-e",
    "global.window={};require(process.argv[1]);console.log(JSON.stringify(window.TRACKS.map(t=>({id:t.id,include:t.include}))))",
    os.path.join(OUT, "content.js")]))

def excluded(p):
    n = p.lower()
    return p.startswith("Day 0/") or "batch_state" in n or "batch-tracker" in n or "batch_status" in n or p.startswith("interactive/")

notes = []
for root, _, files in os.walk(SRC):
    for f in files:
        if f.endswith(".md"):
            rel = os.path.relpath(os.path.join(root, f), SRC).replace(os.sep, "/")
            if not excluded(rel):
                notes.append(rel)
noteset = set(notes)
allmd = set()
for root, _, files in os.walk(SRC):
    for f in files:
        allmd.add(os.path.relpath(os.path.join(root, f), SRC).replace(os.sep, "/"))

def owner(p):
    for t in tracks:
        if p in t["include"]:
            return t["id"]
    best, blen = None, -1
    for t in tracks:
        for inc in t["include"]:
            if inc.endswith("/") and p.startswith(inc) and len(inc) > blen:
                best, blen = t["id"], len(inc)
    return best

md = MarkdownIt("commonmark", {"html": True}).enable(["table", "strikethrough"])

def slugify(text, seen):
    s = re.sub(r"[^\w\- ]", "", text.lower(), flags=re.UNICODE).replace(" ", "-")
    base, n = s, seen.get(s, 0)
    if n:
        s = f"{base}-{n}"
    seen[base] = n + 1
    return s

def route(path, anchor=""):
    return "#/n/" + quote(path, safe="/") + (("@" + anchor) if anchor else "")

def rewrite(href, cur):
    if re.match(r"^[a-z][a-z0-9+.-]*:", href, re.I) or href.startswith("//"):
        return href, True
    if href.startswith("#"):
        return route(cur, unquote(href[1:])), False
    path, _, anchor = href.partition("#")
    path = unquote(path)
    target = posixpath.normpath(posixpath.join(posixpath.dirname(cur), path)) if path else cur
    if target.startswith(".."):
        return href, False
    if target in noteset:
        return route(target, unquote(anchor)), False
    full = os.path.join(SRC, target)
    if os.path.isdir(full) or path.endswith("/"):
        for idx in ("README.md", "index.md"):
            cand = posixpath.join(target, idx) if target != "." else idx
            if cand in noteset:
                return route(cand), False
        return "#/", False
    if target in allmd or os.path.exists(full):
        return "../" + quote(target, safe="/"), True
    return href, False

out = {}
broken = []
for p in sorted(notes):
    tid = owner(p)
    if not tid:
        sys.exit(f"no topic owns {p}")
    text = open(os.path.join(SRC, p), encoding="utf-8", errors="replace").read().replace("\r\n", "\n")
    env = {}
    tokens = md.parse(text, env)
    seen, toc, title = {}, [], None
    for i, tok in enumerate(tokens):
        if tok.type == "heading_open":
            inline = tokens[i + 1]
            txt = "".join(c.content for c in (inline.children or []) if c.type in ("text", "code_inline", "html_inline") and c.type != "html_inline").strip()
            hid = slugify(txt, seen)
            tok.attrSet("id", hid)
            lvl = int(tok.tag[1])
            if lvl == 1 and title is None:
                title = txt
            if lvl in (2, 3):
                toc.append([lvl, hid, txt])
        if tok.type == "inline" and tok.children:
            for c in tok.children:
                if c.type == "link_open":
                    href = c.attrGet("href") or ""
                    new, ext = rewrite(href, p)
                    c.attrSet("href", new)
                    if ext:
                        c.attrSet("target", "_blank"); c.attrSet("rel", "noopener")
                    if not ext and not new.startswith("#"):
                        broken.append((p, href))
                if c.type == "image":
                    src = c.attrGet("src") or ""
                    if not re.match(r"^[a-z]+:", src, re.I):
                        c.attrSet("src", "../" + posixpath.normpath(posixpath.join(posixpath.dirname(p), src)))
        if tok.type == "fence":
            info = (tok.info or "").strip().split()[0] if tok.info else ""
            tok.attrSet("data-lang", info)
    html = md.renderer.render(tokens, md.options, env)
    # mermaid fences -> renderable blocks
    html = re.sub(r'<pre><code[^>]*class="language-mermaid"[^>]*>(.*?)</code></pre>', r'<pre class="mermaid">\1</pre>', html, flags=re.S)
    words = len(re.findall(r"\w+", text))
    out.setdefault(tid, []).append({"p": p, "t": title or posixpath.basename(p)[:-3], "h": html, "toc": toc, "w": words})

incl = {t["id"]: t["include"] for t in tracks}
def order(tid, p):
    inc = incl[tid]
    pos = next((i for i, x in enumerate(inc) if x == p), None)
    if pos is None:
        pos = max((i for i, x in enumerate(inc) if x.endswith("/") and p.startswith(x)), key=lambda i: len(inc[i]), default=99)
    base = posixpath.basename(p).lower()
    return (pos, p.count("/"), 0 if base in ("readme.md", "index.md") else 1, p)
for tid in out:
    out[tid].sort(key=lambda n: order(tid, n["p"]))
os.makedirs(os.path.join(OUT, "notes"), exist_ok=True)
manifest = {}
for tid, items in out.items():
    with open(os.path.join(OUT, "notes", tid + ".js"), "w", encoding="utf-8") as f:
        f.write("NB.load(" + json.dumps(tid) + "," + json.dumps(items, ensure_ascii=False, separators=(",", ":")) + ");\n")
    manifest[tid] = [{"p": n["p"], "t": n["t"], "w": n["w"], "s": [[x[1], x[2]] for x in n["toc"] if x[0] == 2]} for n in items]
with open(os.path.join(OUT, "manifest.js"), "w", encoding="utf-8") as f:
    f.write("window.MANIFEST=" + json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("notes:", len(notes), "topics:", len(out))
for tid in sorted(out, key=lambda t: -sum(len(n["h"]) for n in out[t]))[:5]:
    print(" ", tid, len(out[tid]), "notes", round(sum(len(n["h"]) for n in out[tid]) / 1e6, 2), "MB")
print("unresolved relative links:", len(broken))
for b in broken[:15]:
    print("  ", b)
