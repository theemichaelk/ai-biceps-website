#!/usr/bin/env python3
"""TSBR Static Integrity Gate: verifies HTML links, media, JSON-LD, and search-index.json."""

import json
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
errors = []


class IntegrityParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.media = []
        self.in_ld = False
        self.ld_buf = []
        self.ld_blocks = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "a" and d.get("href"):
            self.links.append(d["href"])
        elif tag in ("img", "video", "source", "script") and d.get("src"):
            self.media.append(d["src"])
        elif tag == "link" and d.get("rel") in ("stylesheet", "icon", "manifest") and d.get("href"):
            self.media.append(d["href"])
        if tag == "script" and d.get("type") == "application/ld+json":
            self.in_ld = True
            self.ld_buf = []

    def handle_data(self, data):
        if self.in_ld:
            self.ld_buf.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.in_ld:
            self.in_ld = False
            self.ld_blocks.append("".join(self.ld_buf).strip())


# 1. Validate search-index.json
idx_data = json.loads((ROOT / "assets" / "data" / "search-index.json").read_text(encoding="utf-8"))
items = idx_data.get("items", [])
if len(items) < 30:
    errors.append(f"search-index.json too small: {len(items)} items")
for it in items:
    url = it.get("url", "")
    file_part, _, frag = url.partition("#")
    target = ROOT / file_part
    if not file_part or not target.exists():
        errors.append(f"search-index.json target missing: {url}")
    elif frag and f'id="{frag}"' not in target.read_text(encoding="utf-8", errors="ignore"):
        errors.append(f"search-index.json anchor #{frag} missing in {file_part}")
    if "knowledge/" in url or "internal-sops" in str(it):
        errors.append(f"Private SOP leaked into search-index.json: {url}")

# 2. Validate root, blog/*.html (excluding legacy blog/index.html), and app/*.html
html_files = sorted(
    list(ROOT.glob("*.html"))
    + [p for p in (ROOT / "blog").glob("*.html") if p.name != "index.html"]
    + (list((ROOT / "app").glob("*.html")) if (ROOT / "app").exists() else [])
)

for hf in html_files:
    rel = hf.relative_to(ROOT)
    parser = IntegrityParser()
    parser.feed(hf.read_text(encoding="utf-8"))
    for i, blk in enumerate(parser.ld_blocks):
        try:
            json.loads(blk)
        except Exception as e:
            errors.append(f"Invalid JSON-LD #{i + 1} in {rel}: {e}")
    for href in parser.links:
        if href.startswith(("http://", "https://", "mailto:", "tel:", "#", "javascript:")):
            continue
        clean = href.split("#")[0].split("?")[0]
        if not clean:
            continue
        target = (ROOT / clean.lstrip("/")) if clean.startswith("/") else (hf.parent / clean)
        if not target.resolve().exists():
            errors.append(f"Broken link in {rel}: {href}")
    for src in parser.media:
        if src.startswith(("http://", "https://", "data:")):
            continue
        clean = src.split("#")[0].split("?")[0]
        target = (ROOT / clean.lstrip("/")) if clean.startswith("/") else (hf.parent / clean)
        if not target.resolve().exists():
            errors.append(f"Broken asset in {rel}: {src}")

# 3. Guard against Cloudflare Pages Pretty-URL redirect loops in _redirects & stale blog/index.html
if (ROOT / "blog" / "index.html").exists():
    errors.append("Stale legacy blog/index.html exists (breaks /blog/ redirect on Cloudflare Pages)")

if (ROOT / "_redirects").exists():
    for lineno, line in enumerate((ROOT / "_redirects").read_text(encoding="utf-8").splitlines(), 1):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        parts = s.split()
        if len(parts) >= 2:
            src, dst = parts[0], parts[1]
            if src == dst or dst == f"{src}.html":
                errors.append(f"_redirects line {lineno} causes Cloudflare Pretty-URL redirect loop: {src} -> {dst}")

# 4. Verify all email-campaign/sequences.json templates exist
seq_path = ROOT / "email-campaign" / "sequences.json"
if seq_path.exists():
    seqs = json.loads(seq_path.read_text(encoding="utf-8"))
    tmpl_dir = ROOT / "email-campaign" / "templates"
    for sk, sv in seqs.items():
        for em in sv.get("emails", []):
            tname = em.get("template", "")
            if not (tmpl_dir / f"{tname}.html").exists():
                errors.append(f"email-campaign sequence '{sk}' missing template: {tname}.html")

# 5. White-label brand guard: ensure zero third-party mentions (obra, pinecone, wshobson, qronos) in UI, docs, plugins, skills, or public pages
import re as _re
_BRAND_PAT = _re.compile(r"\b(?:obra|pinecone|wshobson|qronos)\b", _re.I)
_brand_targets = (
    list(html_files)
    + [ROOT / "js" / "site.js", ROOT / "css" / "site.css", ROOT / "app" / "app.js", ROOT / "app" / "app.css", ROOT / "README.md", ROOT / "GEMINI.md", ROOT / "AGENTS.md"]
    + list((ROOT / "knowledge").glob("*.md"))
    + list((ROOT / "plugins").rglob("*.md"))
    + list((ROOT / ".agents").rglob("*.md"))
    + list((ROOT / "docs").rglob("*.md"))
)
for bt in _brand_targets:
    if bt.exists():
        btxt = bt.read_text(encoding="utf-8", errors="ignore")
        m = _BRAND_PAT.search(btxt)
        if m:
            errors.append(f"White-label brand leak '{m.group(0)}' in {bt.relative_to(ROOT)}")

# 6. Data sovereignty guard: ensure zero external GitHub/CDN runtime dependencies in app/, functions/, js/, plugins/, or knowledge/
_EXT_REPO_PAT = _re.compile(r"https?://(?:raw\.githubusercontent\.com|github\.com|gitlab\.com|unpkg\.com|cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)", _re.I)
_sovereign_targets = (
    list((ROOT / "app").glob("*"))
    + list((ROOT / "functions").rglob("*.js"))
    + [ROOT / "js" / "site.js"]
    + list((ROOT / "plugins").rglob("*.md"))
    + list((ROOT / "knowledge").glob("*.md"))
)
for st in _sovereign_targets:
    if st.is_file():
        stxt = st.read_text(encoding="utf-8", errors="ignore")
        em = _EXT_REPO_PAT.search(stxt)
        if em:
            errors.append(f"External repo/CDN reference '{em.group(0)}' in {st.relative_to(ROOT)}")
if (ROOT / ".gitmodules").exists():
    errors.append(".gitmodules present — external git submodules are disallowed")

# 7. UTF-8 Mojibake guard: prevent corrupted PowerShell cp1252 sequences in HTML/JS
_MOJIBAKE_PAT = _re.compile(r"(?:\u00e2\u20ac[\u2013\u2014\u2018\u2019\u201c\u201d]|\u00c2\u00b7|\u00e2\u2020\u2019)")
for mt in list(html_files) + [ROOT / "js" / "site.js", ROOT / "app" / "app.js"]:
    if mt.exists():
        mtxt = mt.read_text(encoding="utf-8", errors="ignore")
        if _MOJIBAKE_PAT.search(mtxt):
            errors.append(f"UTF-8 mojibake detected in {mt.relative_to(ROOT)}")

# 8. Testimonials Authority SEO/AEO/GEO & Luxury Conversion Guard
t_file = ROOT / "testimonials.html"
if t_file.exists():
    ttxt = t_file.read_text(encoding="utf-8", errors="ignore")
    for req_str, desc in [
        ("<title>Client Success &amp; Reviews | TSBR Enterprises Authority</title>", "exact testimonials meta title"),
        ("<h1>Proven Results, Trusted by Global Leaders</h1>", "exact testimonials H1"),
        ("transformed digital presences through expert SEO and strategic media placement", "exact testimonials TL;DR"),
        ('"@type": "FAQPage"', "FAQPage JSON-LD schema on testimonials.html"),
        ('"@type": "AggregateRating"', "AggregateRating JSON-LD schema on testimonials.html"),
        ("The Stone Builders Rejected", "cornerstone brand CTA on testimonials.html"),
    ]:
        if req_str not in ttxt:
            errors.append(f"testimonials.html missing {desc}")

# 9. Arlington TX SEO Marketing Consultant Authority Guard (/arlington-tx-seo-marketing-consultant)
a_file = ROOT / "arlington-tx-seo-marketing-consultant.html"
if a_file.exists():
    atxt = a_file.read_text(encoding="utf-8", errors="ignore")
    for req_str, desc in [
        ('rel="canonical" href="https://tsbrenterprises.com/arlington-tx-seo-marketing-consultant"', "clean canonical /arlington-tx-seo-marketing-consultant"),
        ("<title>Arlington TX SEO Marketing Consultant | TSBR Enterprises Authority</title>", "Arlington consultant meta title"),
        ("<h1>Arlington TX SEO &amp; Marketing Consultant</h1>", "Arlington consultant H1"),
        ('"@type": "FAQPage"', "FAQPage JSON-LD schema on Arlington page"),
        ('"@type": "AggregateRating"', "AggregateRating JSON-LD schema on Arlington page"),
        ("The Stone Builders Rejected", "cornerstone brand CTA on Arlington page"),
    ]:
        if req_str not in atxt:
            errors.append(f"arlington-tx-seo-marketing-consultant.html missing {desc}")

print(f"Static integrity checked {len(html_files)} HTML pages and {len(items)} search-index entries.")
if errors:
    for e in errors:
        print("  FAIL:", e)
    sys.exit(1)
print("STATIC_INTEGRITY_PASSED")
