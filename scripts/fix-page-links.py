#!/usr/bin/env python3
"""Fix cross-links between merged homepage and legacy subpages."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

BLOG_REDIRECTS = [
    ("/blog/gmb-velocity-system-texas.html", "/blog-gmb-velocity-system-texas.html"),
    ("/blog/google-business-profile-ranking-texas.html", "/blog-google-business-profile-ranking-texas.html"),
    ("/blog/optimizing-for-ai-overviews-texas-businesses.html", "/blog-optimizing-for-ai-overviews-texas-businesses.html"),
    ("/blog/b2b-local-seo-strategies-texas.html", "/blog-b2b-local-seo-strategies-texas.html"),
    ("/blog/citation-building-nap-consistency-texas.html", "/blog-citation-building-nap-consistency-texas.html"),
    ("/blog/ai-first-content-architecture-texas.html", "/blog-ai-first-content-architecture-texas.html"),
]


def fix_home_links():
    fixed = 0
    for p in ROOT.glob("*.html"):
        if p.name == "index.html":
            continue
        text = p.read_text(encoding="utf-8")
        new = text.replace('href="index.html"', 'href="/"').replace("href='index.html'", "href='/'")
        if new != text:
            p.write_text(new, encoding="utf-8", newline="\n")
            fixed += 1
    print(f"Fixed home links in {fixed} pages")


def add_blog_redirects():
    redirects = ROOT / "_redirects"
    lines = redirects.read_text(encoding="utf-8").splitlines() if redirects.exists() else []
    existing = {line.split()[0] for line in lines if line.strip()}
    added = 0
    for src, dst in BLOG_REDIRECTS:
        if src not in existing:
            lines.append(f"{src} {dst} 301")
            added += 1
    redirects.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Added {added} blog guide redirects")


if __name__ == "__main__":
    fix_home_links()
    add_blog_redirects()