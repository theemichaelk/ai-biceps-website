#!/usr/bin/env python3
"""Rebuild all subpages, fix silos, links, redirects, and audit."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

TSBR_GUIDE_SLUGS = [
    "gmb-velocity-system-texas",
    "google-business-profile-ranking-texas",
    "optimizing-for-ai-overviews-texas-businesses",
    "b2b-local-seo-strategies-texas",
    "citation-building-nap-consistency-texas",
    "ai-first-content-architecture-texas",
]

CORE_REDIRECTS = [
    ("/about", "/about.html"),
    ("/services", "/services.html"),
    ("/contact", "/contact.html"),
    ("/privacy", "/privacy.html"),
    ("/testimonials", "/testimonials.html"),
    ("/case-studies", "/case-studies.html"),
    ("/locations", "/locations.html"),
    ("/resources", "/resources.html"),
    ("/ai-news", "/ai-news.html"),
    ("/about.html", "/about.html"),
    ("/services.html", "/services.html"),
]

PHONE_OLD = [
    ("(682) 358-3942", "(682) 358-3942"),
    ("+16823583942", "+16823583942"),
    ("6823583942", "6823583942"),
    ("tel:+16823583942", "tel:+16823583942"),
]


def rebuild_subpages():
    """Run _build.py for all pages except index.html."""
    import _build as b

    print("=== Rebuilding subpages from _build.py ===")
    builders = [
        b.build_about,
        b.build_services,
        b.build_contact,
        b.build_testimonials,
        b.build_case_studies,
        b.build_locations,
        b.build_blog_index,
        b.build_resources,
        b.build_ai_news,
        b.build_blog_posts,
        b.build_service_pages,
        b.build_location_pages,
        b.build_privacy,
        b.build_404,
        b.build_sitemap,
        b.build_robots,
    ]
    for fn in builders:
        name = fn.__name__
        print(f"  {name}...")
        fn()
    print("  Subpages rebuilt.\n")


def regenerate_homepage():
    print("=== Regenerating Lever homepage ===")
    from importlib import import_module

    merge = import_module("scripts.merge-site")
    merge.generate_index()
    print()


def fix_phone_sitewide():
    print("=== Fixing phone numbers ===")
    skip = {".git", "node_modules", "_legacy", "email-campaign", "terminals"}
    count = 0
    for p in ROOT.rglob("*"):
        if not p.is_file() or any(s in p.parts for s in skip):
            continue
        if p.suffix not in {".html", ".py", ".js", ".json", ".xml", ".txt"}:
            continue
        try:
            text = p.read_text(encoding="utf-8")
        except Exception:
            continue
        new = text
        for old, new_val in PHONE_OLD:
            new = new.replace(old, new_val)
        if new != text:
            p.write_text(new, encoding="utf-8", newline="\n")
            count += 1
    print(f"  Updated {count} files.\n")


def fix_html_links():
    """Normalize blog article links and common issues."""
    print("=== Fixing HTML links ===")
    patterns = [
        (r'href="blog/([^"]+)\.html"', r'href="blog/\1"'),
        (r"href='blog/([^']+)\.html'", r"href='blog/\1'"),
        (r'href="/blog/([^"]+)\.html"', r'href="/blog/\1"'),
        (r'href="/blog/privacy"', r'href="/privacy.html"'),
        (r'href="index.html#faq"', r'href="/#faq"'),
        (r'href="index.html"', r'href="/"'),
        (r"href='index.html'", r"href='/'"),
        (r'href="../blog.html"', r'href="/blog.html"'),
        (r'href="blog.html"', r'href="/blog.html"'),
    ]
    skip_dirs = {".git", "node_modules", "_legacy", "email-campaign"}
    count = 0
    for p in ROOT.rglob("*.html"):
        if any(s in p.parts for s in skip_dirs) or p.name == "error.html":
            continue
        text = p.read_text(encoding="utf-8")
        new = text
        for pat, repl in patterns:
            new = re.sub(pat, repl, new)
        if new != text:
            p.write_text(new, encoding="utf-8", newline="\n")
            count += 1
            rel = p.relative_to(ROOT)
            print(f"  Fixed links: {rel}")
    print(f"  {count} HTML files updated.\n")


def delete_broken_root_blog_copies():
    print("=== Removing broken root blog-*.html copies ===")
    for slug in TSBR_GUIDE_SLUGS:
        path = ROOT / f"blog-{slug}.html"
        if path.exists():
            path.unlink()
            print(f"  Deleted {path.name}")
    print()


def delete_stale_blog_html_copies():
    """Remove .html duplicates when extensionless guide files exist."""
    print("=== Removing stale blog/*.html guide copies ===")
    blog_dir = ROOT / "blog"
    for slug in TSBR_GUIDE_SLUGS:
        html_path = blog_dir / f"{slug}.html"
        extless = blog_dir / slug
        if html_path.exists() and extless.exists():
            html_path.unlink()
            print(f"  Deleted blog/{slug}.html (extensionless version exists)")
        elif html_path.exists() and not extless.exists():
            html_path.rename(extless)
            print(f"  Renamed blog/{slug}.html -> blog/{slug}")
    print()


def update_redirects():
    print("=== Updating _redirects ===")
    lines = []
    if (ROOT / "_redirects").exists():
        existing = (ROOT / "_redirects").read_text(encoding="utf-8").splitlines()
        skip_prefixes = {
            "/blog/gmb-velocity",
            "/blog/google-business",
            "/blog/optimizing-for-ai",
            "/blog/b2b-local",
            "/blog/citation-building",
            "/blog/ai-first",
            "/blog-",
        }
        for line in existing:
            if not line.strip():
                continue
            if any(line.startswith(p) for p in skip_prefixes):
                continue
            lines.append(line)

    for src, dst in CORE_REDIRECTS:
        lines.append(f"{src} {dst} 301")

    for slug in TSBR_GUIDE_SLUGS:
        lines.append(f"/blog/{slug}.html /blog/{slug} 301")
        lines.append(f"/blog-{slug}.html /blog/{slug} 301")

    lines.append("/blog.html /blog.html 200")
    seen = set()
    unique = []
    for line in lines:
        key = line.split()[0] if line.split() else line
        if key not in seen:
            seen.add(key)
            unique.append(line)

    (ROOT / "_redirects").write_text("\n".join(unique) + "\n", encoding="utf-8")
    print(f"  Wrote {len(unique)} redirect rules.\n")


def update_headers_for_tsbr_guides():
    print("=== Updating _headers for TSBR guide articles ===")
    headers_path = ROOT / "_headers"
    lines = headers_path.read_text(encoding="utf-8").splitlines() if headers_path.exists() else []
    existing_paths = {line.split()[0] for line in lines if line and not line.startswith(" ")}
    for slug in TSBR_GUIDE_SLUGS:
        path = f"/blog/{slug}"
        if path not in existing_paths:
            lines.append(f"{path}")
            lines.append("  Content-Type: text/html; charset=utf-8")
            lines.append("")
    headers_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")
    print("  Done.\n")


def audit_links():
    print("=== Link audit ===")
    html_files = list(ROOT.glob("*.html"))
    blog_guides = {f"blog/{s}" for s in TSBR_GUIDE_SLUGS}
    issues = []

    href_re = re.compile(r'href="([^"#?][^"]*)"')

    for p in html_files:
        text = p.read_text(encoding="utf-8", errors="ignore")
        for href in href_re.findall(text):
            if href.startswith(("http", "mailto:", "tel:", "#", "javascript:", "/#")):
                continue
            if href.startswith("!"):
                continue
            clean = href.lstrip("/")
            if clean.endswith(".html"):
                target = ROOT / clean
            elif "/" in clean and not clean.startswith("blog/"):
                target = ROOT / clean
            elif clean.startswith("blog/"):
                if clean.endswith(".html"):
                    target = ROOT / clean
                else:
                    target = ROOT / clean
            elif clean in ("", "blog"):
                continue
            else:
                target = ROOT / clean
                if not target.exists() and not (ROOT / f"{clean}.html").exists():
                    if clean.endswith(".html") or clean in blog_guides or "blog/" in clean:
                        alt = ROOT / "blog" / clean.replace("blog/", "")
                        if not alt.exists():
                            issues.append((p.name, href, "missing"))
                    elif not (ROOT / f"{clean}.html").exists():
                        issues.append((p.name, href, "missing"))

    old_phone = sum(
        1 for p in html_files if "(682) 206-4178" in p.read_text(encoding="utf-8", errors="ignore")
    )
    guide_files = sum(1 for s in TSBR_GUIDE_SLUGS if (ROOT / "blog" / s).exists())
    stale_guide_html = sum(1 for s in TSBR_GUIDE_SLUGS if (ROOT / "blog" / f"{s}.html").exists())

    print(f"  Root HTML pages: {len(html_files)}")
    print(f"  sitemap.xml: {(ROOT / 'sitemap.xml').exists()}")
    print(f"  robots.txt: {(ROOT / 'robots.txt').exists()}")
    print(f"  TSBR guide posts (extensionless): {guide_files}/{len(TSBR_GUIDE_SLUGS)}")
    print(f"  Stale blog/*.html guides: {stale_guide_html}")
    print(f"  Old phone remaining: {old_phone}")
    print(f"  Link issues: {len(issues)}")
    for name, href, kind in issues[:25]:
        print(f"    [{kind}] {name} -> {href}")
    if len(issues) > 25:
        print(f"    ... and {len(issues) - 25} more")
    print()
    return len(issues), old_phone


def main():
    rebuild_subpages()
    regenerate_homepage()
    delete_broken_root_blog_copies()
    delete_stale_blog_html_copies()
    fix_html_links()
    fix_phone_sitewide()
    update_redirects()
    update_headers_for_tsbr_guides()
    issues, old_phone = audit_links()
    stale = sum(1 for s in TSBR_GUIDE_SLUGS if (ROOT / "blog" / f"{s}.html").exists())
    missing_guides = len(TSBR_GUIDE_SLUGS) - sum(
        1 for s in TSBR_GUIDE_SLUGS if (ROOT / "blog" / s).exists()
    )
    if issues > 0 or old_phone > 0 or stale > 0 or missing_guides > 0:
        print("Audit found remaining issues — review above.")
        sys.exit(1)
    print("Audit passed. Site siloed and rebuilt.")


if __name__ == "__main__":
    try:
        main()
        sys.exit(0)
    except Exception as exc:
        print(f"\nFATAL: {exc}", file=sys.stderr)
        sys.exit(1)