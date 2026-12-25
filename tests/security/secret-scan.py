#!/usr/bin/env python3
"""TSBR Security Gate: scans tracked/public files for secrets and enforces deploy exclusions."""

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SKIP_DIRS = {"node_modules", ".git", "__pycache__", ".wrangler"}
SKIP_FILES = {".env"}
BINARY_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".mp4", ".woff", ".woff2", ".ttf", ".eot", ".otf", ".pdf"}

SECRET_PATTERNS = [
    ("Vector DB key", re.compile(r"pcsk_[A-Za-z0-9_\-]{10,}")),
    ("Google/Gemini key", re.compile(r"(?:AIza[0-9A-Za-z\-_]{30,}|AQ\.Ab[0-9A-Za-z\-_]{20,})")),
    ("Cloudflare token", re.compile(r"cfat_[A-Za-z0-9_\-]{20,}")),
    ("Brevo key", re.compile(r"xkeysib-[A-Za-z0-9\-]{20,}")),
    ("Stripe secret key", re.compile(r"(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}")),
    ("OpenAI key", re.compile(r"sk-proj-[A-Za-z0-9_\-]{20,}")),
    ("Anthropic key", re.compile(r"sk-ant-[A-Za-z0-9_\-]{20,}")),
    ("OpenRouter key", re.compile(r"sk-or-v1-[A-Za-z0-9]{32,}")),
    ("fal.ai key", re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}")),
]

errors = []
scanned = 0

for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
    for fn in filenames:
        if fn in SKIP_FILES:
            continue
        p = Path(dirpath) / fn
        if p.suffix.lower() in BINARY_EXTS:
            continue
        scanned += 1
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for label, pat in SECRET_PATTERNS:
            if pat.search(txt):
                errors.append(f"{label} found in {p.relative_to(ROOT)}")

deploy_cfg = json.loads((ROOT / "deploy.config.json").read_text(encoding="utf-8"))
excludes = set(deploy_cfg.get("exclude", []))
for req in (".env", "knowledge", ".agents", "GEMINI.md", "AGENTS.md", "docs", "tests", "plugins", "scripts"):
    if req not in excludes:
        errors.append(f"deploy.config.json missing required exclude: {req}")

print(f"Secret scan checked {scanned} files and deploy.config.json exclusions.")
if errors:
    for e in errors:
        print("  FAIL:", e)
    sys.exit(1)
print("SECRET_SCAN_PASSED")
