#!/usr/bin/env python3
"""Fix remaining S3 URLs across all blog files."""

import gzip
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BLOG = ROOT / "blog"
S3_HOSTS = [
    "tsbrenterprises.com.s3-website.eu-west-3.amazonaws.com",
    "tsbrenterprises.s3-website.eu-west-3.amazonaws.com",
]
PROD = "https://tsbrenterprises.com"


def fix_content(content: str) -> str:
    for host in S3_HOSTS:
        content = content.replace(f"http://{host}/", "/")
        content = content.replace(f"https://{host}/", "/")

    def canonical_repl(m):
        path = m.group(2)
        if path.startswith("/blog"):
            return f'{m.group(1)}{PROD}{path}{m.group(3)}'
        return m.group(0)

    content = re.sub(
        r'(rel="canonical"\s+href=")(/[^"]*)(")',
        canonical_repl,
        content,
    )
    content = re.sub(
        r'(<loc>)(/blog/[^<]*)',
        lambda m: f"{m.group(1)}{PROD}{m.group(2)}",
        content,
    )
    return content


def main():
    fixed = 0
    decompressed = 0
    for p in BLOG.rglob("*"):
        if not p.is_file():
            continue
        try:
            raw = p.read_bytes()
            if len(raw) >= 2 and raw[:2] == b"\x1f\x8b":
                raw = gzip.decompress(raw)
                decompressed += 1
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                continue
            if any(h in text for h in S3_HOSTS):
                new = fix_content(text)
                p.write_text(new, encoding="utf-8", newline="\n")
                fixed += 1
                print(f"  Fixed: {p.relative_to(ROOT)}")
        except Exception as e:
            print(f"  Error {p}: {e}")

    print(f"\nDecompressed: {decompressed}, Fixed URLs: {fixed}")

    remaining = 0
    for p in BLOG.rglob("*"):
        if p.is_file():
            try:
                txt = p.read_text(encoding="utf-8", errors="ignore")
                if any(h in txt for h in S3_HOSTS):
                    remaining += 1
            except Exception:
                pass
    print(f"Files still containing S3 host: {remaining}")


if __name__ == "__main__":
    main()