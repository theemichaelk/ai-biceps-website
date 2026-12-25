#!/usr/bin/env python3
"""Update phone number across all site files."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REPLACEMENTS = [
    ("(682) 358-3942", "(682) 358-3942"),
    ("+16823583942", "+16823583942"),
    ("6823583942", "6823583942"),
    ("682-358-3942", "682-358-3942"),
    ("tel:+16823583942", "tel:+16823583942"),
]

SKIP_DIRS = {".git", "node_modules", "_legacy", "blog", "email-campaign", "terminals"}

def main():
    count = 0
    for p in ROOT.rglob("*"):
        if not p.is_file():
            continue
        if any(s in p.parts for s in SKIP_DIRS):
            continue
        if p.suffix not in {".html", ".py", ".js", ".json", ".md", ".xml", ".txt", ".css"}:
            continue
        try:
            text = p.read_text(encoding="utf-8")
        except Exception:
            continue
        new = text
        for old, new_val in REPLACEMENTS:
            new = new.replace(old, new_val)
        if new != text:
            p.write_text(new, encoding="utf-8", newline="\n")
            count += 1
            print(f"  Updated: {p.relative_to(ROOT)}")
    print(f"\nUpdated {count} files")


if __name__ == "__main__":
    main()