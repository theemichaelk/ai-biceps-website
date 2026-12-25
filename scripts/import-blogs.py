#!/usr/bin/env python3
"""Download, decompress, and fix all TSBR blog posts from S3 reference site."""

import gzip
import io
import os
import re
import sys
import urllib.request
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLOG_DIR = ROOT / "blog"
BASE_URL = "http://tsbrenterprises.com.s3-website.eu-west-3.amazonaws.com"
PROD_DOMAIN = "https://tsbrenterprises.com"
S3_HOSTS = [
    "tsbrenterprises.com.s3-website.eu-west-3.amazonaws.com",
    "tsbrenterprises.s3-website.eu-west-3.amazonaws.com",
]

# 74 URLs from user (category/slug without /blog/ prefix)
ARTICLES = [
    ("Uncategorized", "new-in-rtechnology-meta-invests-900-million-in-cred-names-kunal-shah-as-whatsapps-global-ceo"),
    ("dfw-marketing", "measuring-roi-for-dfw-seo"),
    ("link-building", "link-building-agency-or-diy"),
    ("seo-strategies", "local-seo-diy-or-managed"),
    ("dfw-marketing", "online-reviews-in-dfw-seo"),
    ("google-maps", "audit-your-google-maps-seo"),
    ("local-seo", "measuring-local-seo-success-simply"),
    ("seo-strategies", "seo-strategies-from-the-stone-builders"),
    ("link-building", "building-safe-high-quality-backlinks"),
    ("google-maps", "google-maps-and-organic-search"),
    ("seo-strategies", "voice-search-tips-for-dfw-businesses"),
    ("dfw-marketing", "diy-or-managed-seo-for-dfw"),
    ("local-seo", "optimizing-location-pages-for-dallas"),
    ("link-building", "google-maps-seo-for-local-links"),
    ("google-maps", "geotagging-and-local-content-impact"),
    ("local-seo", "handling-reviews-for-stone-builders"),
    ("dfw-marketing", "local-seo-services-in-dfw-explained"),
    ("seo-strategies", "boost-dfw-local-search-rankings"),
    ("link-building", "link-building-errors-in-local-seo"),
    ("dfw-marketing", "mobile-seo-and-local-rankings"),
    ("google-maps", "enhancing-google-maps-with-schema"),
    ("local-seo", "local-seo-agency-services-and-costs"),
    ("google-maps", "optimize-google-maps-for-locations"),
    ("link-building", "measuring-roi-in-local-link-building"),
    ("seo-strategies", "measuring-roi-for-local-seo"),
    ("seo-strategies", "eeats-role-in-local-seo"),
    ("dfw-marketing", "seo-success-stories-from-dfw"),
    ("local-seo", "local-seo-mobile-and-schema-tips"),
    ("link-building", "local-link-building-success-stories"),
    ("google-maps", "nap-consistency-for-local-seo"),
    ("local-seo", "local-seo-boosts-foot-traffic"),
    ("dfw-marketing", "optimize-google-my-business-for-dfw"),
    ("link-building", "essential-link-building-tools-for-seo"),
    ("seo-strategies", "seo-tips-for-stone-builders"),
    ("google-maps", "increase-google-reviews-for-visibility"),
    ("dfw-marketing", "link-building-campaign-guide-for-dfw"),
    ("local-seo", "improving-local-seo-in-dfw"),
    ("google-maps", "google-maps-ranking-factors-explained"),
    ("seo-strategies", "9239-link-building-for-local-seo"),
    ("link-building", "local-link-building-outreach-guide"),
    ("seo-strategies", "boost-dfw-business-foot-traffic-with-google-maps"),
    ("local-seo", "local-seo-management-checklist"),
    ("dfw-marketing", "selecting-a-local-seo-agency"),
    ("google-maps", "optimizing-your-google-maps-listing"),
    ("google-maps", "seo-consultants-in-arlington-texas"),
    ("google-maps", "local-seo-consultants-to-consider"),
    ("google-maps", "local-pay-per-click-services"),
    ("google-maps", "insights-from-seo-marketing-experts"),
    ("google-maps", "home-builder-marketing-strategies"),
    ("google-maps", "finding-local-seo-services-easily"),
    ("google-maps", "effective-strategies-for-construction-marketing"),
    ("google-maps", "arlington-seo-marketing-consultants-guide"),
    ("google-maps", "arlington-seo-agency-insights"),
    ("google-maps", "arlington-dallas-seo-marketing-insights"),
    ("google-maps", "1578-optimizing-your-google-maps-listing"),
    ("google-maps", "seo-insights-for-arlington-texas"),
    ("google-maps", "understanding-seo-experts-today"),
    ("google-maps", "understanding-pay-per-click-agencies"),
    ("google-maps", "understanding-arlington-seo-challenges"),
    ("google-maps", "seo-strategies-for-grand-prairie"),
    ("google-maps", "seo-strategies-for-arlington-tx"),
    ("google-maps", "seo-strategies-for-arlington-contractors"),
    ("google-maps", "seo-services-in-arlington-tx"),
    ("google-maps", "seo-marketing-strategies-for-arlington"),
    ("google-maps", "seo-marketing-in-arlington-dallas"),
    ("google-maps", "seo-marketing-help-in-arlington"),
    ("local-seo", "local-link-building-for-dfw-businesses"),
    ("google-maps", "optimizing-your-google-business-profile"),
    ("link-building", "selecting-local-seo-link-strategies"),
    ("seo-strategies", "7844-local-seo-tips-for-dfw-businesses"),
    ("google-maps", "understanding-google-maps-seo"),
    ("local-seo", "optimize-your-google-business-profile"),
    ("dfw-marketing", "local-seo-tips-for-dfw-businesses"),
    ("link-building", "link-building-for-local-seo"),
]

EXTRA_PAGES = [
    "blog/",
    "blog/dfw-marketing/",
    "blog/link-building/",
    "blog/seo-strategies/",
    "blog/google-maps/",
    "blog/local-seo/",
    "blog/privacy",
    "blog/feed",
    "blog/sitemap.xml",
    "blog/robots.txt",
]


def fetch_url(path: str) -> bytes | None:
    url = f"{BASE_URL}/{path.lstrip('/')}"
    req = urllib.request.Request(url, headers={"Accept-Encoding": "gzip"})
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = resp.read()
            if resp.headers.get("Content-Encoding") == "gzip" or (len(data) >= 2 and data[0:2] == b"\x1f\x8b"):
                data = gzip.decompress(data)
            return data
    except urllib.error.HTTPError as e:
        print(f"  FAIL {e.code}: {url}")
        return None
    except Exception as e:
        print(f"  ERROR: {url} — {e}")
        return None


def fix_html(content: str) -> str:
    """Replace absolute S3 URLs with site-relative paths; canonicals use production domain."""
    for host in S3_HOSTS:
        content = content.replace(f"http://{host}/", "/")
        content = content.replace(f"https://{host}/", "/")

    # Canonical and og:url should use production HTTPS domain
    content = re.sub(
        r'(rel="canonical"\s+href=")(/blog/[^"]*)"',
        lambda m: f'{m.group(1)}{PROD_DOMAIN}{m.group(2)}"',
        content,
    )
    content = re.sub(
        r'("@id"\s*:\s*")(/blog/[^"]*)"',
        lambda m: f'{m.group(1)}{PROD_DOMAIN}{m.group(2)}"',
        content,
    )
    content = re.sub(
        r'(property="og:url"\s+content=")(/blog/[^"]*)"',
        lambda m: f'{m.group(1)}{PROD_DOMAIN}{m.group(2)}"',
        content,
    )
    # Fix image/logo URLs in JSON-LD to relative (already done above)
    return content


def is_gzip_file(path: Path) -> bool:
    try:
        with open(path, "rb") as f:
            magic = f.read(2)
        return magic == b"\x1f\x8b"
    except OSError:
        return False


def decompress_file(path: Path) -> bool:
    if not path.is_file() or not is_gzip_file(path):
        return False
    try:
        with gzip.open(path, "rb") as f:
            data = f.read()
        path.write_bytes(data)
        return True
    except Exception as e:
        print(f"  Decompress error {path}: {e}")
        return False


def save_content(dest: Path, data: bytes, is_html: bool = True) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if is_html:
        text = data.decode("utf-8", errors="replace")
        text = fix_html(text)
        dest.write_text(text, encoding="utf-8", newline="\n")
    else:
        dest.write_bytes(data)


def download_article(category: str, slug: str) -> str:
    path = f"blog/{category}/{slug}"
    dest = BLOG_DIR / category / slug
    data = fetch_url(path)
    if data is None:
        return "missing"
    save_content(dest, data)
    return "ok"


def download_extra_page(path: str) -> str:
    clean = path.rstrip("/")
    if path.endswith("/"):
        dest = BLOG_DIR / Path(clean).relative_to("blog") / "index.html"
    elif path.endswith(".xml") or path.endswith(".txt"):
        dest = BLOG_DIR / Path(path).relative_to("blog")
    else:
        dest = BLOG_DIR / Path(path).relative_to("blog")

    data = fetch_url(path)
    if data is None:
        return "missing"

    is_html = not (path.endswith(".xml") or path.endswith(".txt") or path == "blog/feed")
    if path == "blog/feed":
        is_html = False
    save_content(dest, data, is_html=is_html)
    return "ok"


def decompress_all_gzip() -> int:
    count = 0
    for p in BLOG_DIR.rglob("*"):
        if p.is_file() and is_gzip_file(p):
            if decompress_file(p):
                count += 1
                print(f"  Decompressed: {p.relative_to(ROOT)}")
    return count


def generate_redirects() -> None:
    lines = []
    for category, slug in ARTICLES:
        if category == "Uncategorized":
            continue
        src = f"/{category}/{slug}"
        dst = f"/blog/{category}/{slug}"
        lines.append(f"{src} {dst} 301")

    # Blog index aliases
    lines.append("/blog/index.html /blog/ 301")

    redirects_path = ROOT / "_redirects"
    redirects_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {len(lines)} redirects to _redirects")


def audit_articles() -> dict:
    results = {"ok": [], "missing": [], "invalid": []}
    for category, slug in ARTICLES:
        dest = BLOG_DIR / category / slug
        if not dest.exists():
            results["missing"].append(f"{category}/{slug}")
            continue
        try:
            text = dest.read_text(encoding="utf-8")
        except Exception:
            results["invalid"].append(f"{category}/{slug}")
            continue
        if not text.strip().startswith("<!") and "<html" not in text[:500].lower():
            results["invalid"].append(f"{category}/{slug}")
            continue
        if any(h in text for h in S3_HOSTS):
            results["invalid"].append(f"{category}/{slug} (still has S3 URLs)")
            continue
        results["ok"].append(f"{category}/{slug}")
    return results


def main():
    os.chdir(ROOT)
    print("=== Step 1: Decompress existing gzip files ===")
    n = decompress_all_gzip()
    print(f"Decompressed {n} files\n")

    print("=== Step 2: Download blog articles ===")
    stats = {"ok": 0, "missing": 0}
    for category, slug in ARTICLES:
        label = f"{category}/{slug}"
        status = download_article(category, slug)
        stats[status] = stats.get(status, 0) + 1
        print(f"  [{status.upper()}] {label}")

    print(f"\nDownloaded: {stats.get('ok', 0)}, Missing: {stats.get('missing', 0)}\n")

    print("=== Step 3: Download blog index & category pages ===")
    for page in EXTRA_PAGES:
        status = download_extra_page(page)
        print(f"  [{status.upper()}] {page}")

    print("\n=== Step 4: Decompress any remaining gzip ===")
    n2 = decompress_all_gzip()
    print(f"Decompressed {n2} additional files\n")

    print("=== Step 5: Generate _redirects ===")
    generate_redirects()

    print("\n=== Step 6: Audit ===")
    audit = audit_articles()
    print(f"  OK: {len(audit['ok'])}")
    print(f"  Missing: {len(audit['missing'])}")
    for m in audit["missing"]:
        print(f"    - {m}")
    print(f"  Invalid: {len(audit['invalid'])}")
    for i in audit["invalid"]:
        print(f"    - {i}")

    if audit["invalid"]:
        sys.exit(1)
    print("\nDone.")


if __name__ == "__main__":
    main()