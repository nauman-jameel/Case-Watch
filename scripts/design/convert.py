"""Convert design boards (.dc.html files downloaded from the design artifact) into the app.

  page CSS (<head> and <helmet> styles) -> src/design/pages/<board>.css
  linked shared sheets                  -> src/design/sheets.json
  board markup                          -> <out>/<board>.html (reference for porting; not used by the app)
  icons missing from the sprite         -> src/design/sprite.svg.txt

Usage: python3 -I convert.py <boards-dir> <repo-root> <out-dir> <boards.txt>
  boards.txt lists one board file name (without .dc.html) per line.
Then: python3 -I outline.py <chars> <board> ... (run inside <out-dir>) prints a text outline of each board's markup.
"""
import json, re, sys, os, glob
src, repo, out = sys.argv[1], sys.argv[2], sys.argv[3]
boards = [l.strip() for l in open(sys.argv[4]) if l.strip()]
os.makedirs(out, exist_ok=True)
sheets_path = f"{repo}/src/design/sheets.json"
sheets = json.load(open(sheets_path))
sprite_path = f"{repo}/src/design/sprite.svg.txt"
sprite = open(sprite_path).read()
have = set(re.findall(r'<symbol id="([^"]+)"', sprite))
assets = set()
new_syms = []
for b in boards:
    t = open(f"{src}/{b}.dc.html").read()
    head = t[:t.index("<body>")]
    links = [h for h in re.findall(r'<link rel="stylesheet" href="([^"]+)"', head) if not h.startswith("http")]
    h = t[t.index("<helmet>"):t.index("</helmet>")]
    css = "\n".join(re.findall(r"<style[^>]*>(.*?)</style>", head, re.S) + re.findall(r"<style[^>]*>(.*?)</style>", h, re.S)).replace('url("ds/', 'url("/ds/')
    open(f"{repo}/src/design/pages/{b}.css", "w").write(css)
    sheets[b] = links
    body = t[t.index("</helmet>") + 9:t.index("</x-dc>")]
    m = re.match(r'\s*<svg[^>]*style="display:none"[^>]*>(.*?)</svg>', body, re.S)
    if m:
        for sym, sid in re.findall(r'(<symbol id="([^"]+)".*?</symbol>)', m.group(1), re.S):
            if sid not in have:
                have.add(sid); new_syms.append(re.sub(r'></(path|circle|rect|line|polyline|polygon|ellipse)>', '/>', sym))
        body = body[m.end():]
    assets.update(re.findall(r'(?:src|href)="((?:\.\/)?assets/[^"]+)"', body))
    open(f"{out}/{b}.html", "w").write(body.strip() + "\n")
json.dump(dict(sorted(sheets.items())), open(sheets_path, "w"), indent=1)
if new_syms:
    open(sprite_path, "w").write(sprite.rstrip("\n") + "\n" + "\n".join(new_syms) + "\n")
print("boards", len(boards), "new icons", len(new_syms), [re.search(r'id="([^"]+)"', s).group(1) for s in new_syms])
print("assets", sorted(assets))
