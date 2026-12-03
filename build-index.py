import json, re, os, html, datetime

BASE = os.path.dirname(os.path.abspath(__file__))
SITE = "https://zeroclear2013.github.io"

posts = json.load(open(os.path.join(BASE, "posts.json"), encoding="utf-8"))

def plain(md):
    md = re.sub(r"```[\s\S]*?```", " ", md)
    md = re.sub(r"^#{1,6}\s*", "", md, flags=re.M)
    md = re.sub(r"[`>*_]", "", md)
    md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"^\s*[-+]\s+", "", md, flags=re.M)
    md = re.sub(r"\s+", " ", md)
    return md.strip()

index = []
for p in posts:
    path = os.path.join(BASE, "posts", p["slug"] + ".md")
    body = plain(open(path, encoding="utf-8").read()) if os.path.exists(path) else ""
    index.append({"slug": p["slug"], "title": p["title"], "tags": p.get("tags", []), "text": body})

with open(os.path.join(BASE, "search.json"), "w", encoding="utf-8") as f:
    json.dump(index, f, ensure_ascii=False)

now = datetime.datetime.now(datetime.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S GMT")
items = []
for p in posts:
    url = f"{SITE}/posts/{p['slug']}.html"
    entry = next((x for x in index if x["slug"] == p["slug"]), None)
    desc = (entry["text"][:160] if entry else p["title"])
    cats = "".join(f"<category>{html.escape(t)}</category>" for t in p.get("tags", []))
    items.append(
        "    <item>\n"
        f"      <title>{html.escape(p['title'])}</title>\n"
        f"      <link>{url}</link>\n"
        f'      <guid isPermaLink="true">{url}</guid>\n'
        f"      <description>{html.escape(desc)}</description>\n"
        f"      {cats}\n"
        "    </item>"
    )

feed = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<rss version="2.0">\n  <channel>\n'
    "    <title>ZERO · 写点东西</title>\n"
    f"    <link>{SITE}/</link>\n"
    "    <description>C++、CSP-J、ESP32 和 Godot 的笔记。</description>\n"
    "    <language>zh-CN</language>\n"
    f"    <lastBuildDate>{now}</lastBuildDate>\n"
    + "\n".join(items) +
    "\n  </channel>\n</rss>\n"
)
with open(os.path.join(BASE, "feed.xml"), "w", encoding="utf-8") as f:
    f.write(feed)

print("search.json", len(index), "posts; feed.xml written")