#!/usr/bin/env python3
"""TSBR Enterprises — Pinecone Knowledge Sync & Local Semantic Index Builder.

Zero external dependencies (Python 3.11+ stdlib only).
Uses Pinecone Integrated Embeddings API (llama-text-embed-v2) when PINECONE_API_KEY
is set, and always generates assets/data/search-index.json for localhost & resilient
offline fallback (strictly public-site content only — never internal SOPs).

Usage:
  python scripts/sync-pinecone.py --dry-run
  python scripts/sync-pinecone.py --create-index
  python scripts/sync-pinecone.py --upsert
  python scripts/sync-pinecone.py --query "Houston commercial contracting Map Pack"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import date
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = ROOT / "knowledge"
LOCAL_INDEX_PATH = ROOT / "assets" / "data" / "search-index.json"
PINECONE_API_VERSION = "2025-04"

SKIP_PUBLIC_FILES = {"404.html", "error.html", "privacy.html"}

METRO_MAP = {
    "arlington": "Arlington / DFW",
    "dallas": "Dallas",
    "fort-worth": "Fort Worth",
    "plano-frisco": "Plano / Frisco",
    "houston": "Houston",
    "the-woodlands": "Houston",
    "austin": "Austin",
    "round-rock": "Austin",
    "san-antonio": "San Antonio",
    "texas-statewide": "Statewide",
}


def load_dotenv() -> None:
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for raw in env_file.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


class MainTextExtractor(HTMLParser):
    """Extract title, description, headings, FAQs, and clean <main> text."""

    def __init__(self) -> None:
        super().__init__()
        self.title = ""
        self.description = ""
        self.h1 = ""
        self.sections: list[tuple[str, str]] = []
        self.faqs: list[tuple[str, str]] = []

        self._in_title = False
        self._in_main = False
        self._in_h1 = False
        self._in_heading = False
        self._in_summary = False
        self._in_faq_body = False
        self._skip_depth = 0

        self._cur_heading = "Overview"
        self._cur_buf: list[str] = []
        self._heading_buf: list[str] = []
        self._faq_q = ""
        self._faq_a_buf: list[str] = []

    def _flush_section(self) -> None:
        txt = re.sub(r"\s+", " ", " ".join(self._cur_buf)).strip()
        if len(txt) >= 40:
            self.sections.append((self._cur_heading, txt))
        self._cur_buf = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        d = dict(attrs)
        if tag == "title":
            self._in_title = True
        elif tag == "meta" and (d.get("name") or "").lower() == "description":
            self.description = (d.get("content") or "").strip()
        elif tag == "main":
            self._in_main = True
        elif self._in_main:
            if tag in ("script", "style", "noscript", "svg", "form", "nav"):
                self._skip_depth += 1
                return
            if self._skip_depth > 0:
                return
            if tag == "h1":
                self._in_h1 = True
            elif tag in ("h2", "h3"):
                self._flush_section()
                self._in_heading = True
                self._heading_buf = []
            elif tag == "summary":
                self._in_summary = True
                self._faq_q = ""
            elif tag == "div" and ("faq-body" in (d.get("class") or "")):
                self._in_faq_body = True
                self._faq_a_buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        elif tag == "main":
            self._flush_section()
            self._in_main = False
        elif self._in_main:
            if tag in ("script", "style", "noscript", "svg", "form", "nav") and self._skip_depth > 0:
                self._skip_depth -= 1
                return
            if self._skip_depth > 0:
                return
            if tag == "h1":
                self._in_h1 = False
            elif tag in ("h2", "h3") and self._in_heading:
                self._in_heading = False
                h = re.sub(r"\s+", " ", " ".join(self._heading_buf)).strip()
                if h:
                    self._cur_heading = h
            elif tag == "summary" and self._in_summary:
                self._in_summary = False
            elif tag == "div" and self._in_faq_body:
                self._in_faq_body = False
                q = re.sub(r"\s+", " ", self._faq_q).strip()
                a = re.sub(r"\s+", " ", " ".join(self._faq_a_buf)).strip()
                if q and a:
                    self.faqs.append((q, a))

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data
            return
        if not self._in_main or self._skip_depth > 0:
            return
        clean = data.strip()
        if not clean:
            return
        if self._in_h1:
            self.h1 += (" " if self.h1 else "") + clean
        elif self._in_heading:
            self._heading_buf.append(clean)
        elif self._in_summary:
            self._faq_q += (" " if self._faq_q else "") + clean
        elif self._in_faq_body:
            self._faq_a_buf.append(clean)
        else:
            self._cur_buf.append(clean)


def classify_page(rel: str) -> tuple[str, str]:
    rel_l = rel.lower().replace("\\", "/")
    metro = "Statewide"
    for key, label in METRO_MAP.items():
        if key in rel_l:
            metro = label
            break

    if rel_l.startswith("blog/"):
        return "blog", metro
    if "seo-marketing-consultant" in rel_l or rel_l == "locations.html":
        return "location", metro
    if rel_l in (
        "services.html",
        "gmb-optimization.html",
        "ai-search-optimization.html",
        "local-seo-texas.html",
        "b2b-lead-generation.html",
    ):
        return "service", metro
    if rel_l in ("case-studies.html", "testimonials.html"):
        return "case-study", metro
    return "core", metro


def chunk_text(text: str, max_chars: int = 760) -> list[str]:
    if len(text) <= max_chars:
        return [text]
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, cur = [], ""
    for s in sentences:
        if len(cur) + len(s) + 1 <= max_chars:
            cur = f"{cur} {s}".strip()
        else:
            if cur:
                chunks.append(cur)
            cur = s[:max_chars]
    if cur:
        chunks.append(cur)
    return chunks


def make_id(namespace: str, key: str) -> str:
    digest = hashlib.sha1(f"{namespace}:{key}".encode("utf-8")).hexdigest()[:16]
    safe = re.sub(r"[^a-z0-9-]+", "-", key.lower()).strip("-")[:40]
    return f"{safe}-{digest}"


def build_public_records() -> tuple[list[dict], list[dict]]:
    """Return (pinecone_records, compact_local_index_entries)."""
    today = date.today().isoformat()
    html_files = sorted(ROOT.glob("*.html")) + sorted((ROOT / "blog").glob("*.html"))
    records: list[dict] = []
    local_entries: list[dict] = []

    for path in html_files:
        rel = path.relative_to(ROOT).as_posix()
        if rel in SKIP_PUBLIC_FILES or rel == "blog/index.html":
            continue

        ext = MainTextExtractor()
        ext.feed(path.read_text(encoding="utf-8", errors="replace"))
        category, metro = classify_page(rel)
        title = re.sub(r"\s*\|\s*TSBR.*$", "", ext.title.strip()) or ext.h1 or rel
        desc = ext.description or (ext.sections[0][1][:220] if ext.sections else "")

        # Compact page-level entry for local semantic fallback
        body_preview = " ".join(s[1] for s in ext.sections[:5])[:900]
        local_entries.append(
            {
                "id": make_id("local", rel),
                "url": rel,
                "title": title,
                "category": category,
                "metro": metro,
                "description": desc,
                "text": f"{title}. {desc} {body_preview}".strip(),
            }
        )

        # Granular section chunks for Pinecone
        for s_idx, (heading, body) in enumerate(ext.sections):
            for c_idx, piece in enumerate(chunk_text(body)):
                records.append(
                    {
                        "_id": make_id("public-site", f"{rel}#s{s_idx}-{c_idx}"),
                        "text": f"{title} — {heading}: {piece}",
                        "url": rel,
                        "title": title,
                        "section": heading,
                        "category": category,
                        "metro": metro,
                        "updated": today,
                    }
                )

        # Dedicated FAQ entries (great for RAG & AI Advisor)
        for f_idx, (q, a) in enumerate(ext.faqs):
            records.append(
                {
                    "_id": make_id("public-site", f"{rel}#faq{f_idx}"),
                    "text": f"FAQ ({title}): {q} Answer: {a}",
                    "url": rel,
                    "title": title,
                    "section": q[:120],
                    "category": "faq",
                    "metro": metro,
                    "updated": today,
                }
            )
            if rel in ("index.html", "gmb-optimization.html", "ai-search-optimization.html", "contact.html"):
                local_entries.append(
                    {
                        "id": make_id("local-faq", f"{rel}#{f_idx}"),
                        "url": f"{rel}#faq" if rel == "index.html" else rel,
                        "title": q,
                        "category": "faq",
                        "metro": metro,
                        "description": a[:260],
                        "text": f"{q} {a}",
                    }
                )

    return records, local_entries


def strip_frontmatter(raw: str) -> tuple[dict[str, str], str]:
    meta: dict[str, str] = {}
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", raw, re.DOTALL)
    if not m:
        return meta, raw
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith(" ") and not line.startswith("-"):
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip().strip('"').strip("'")
    return meta, raw[m.end() :]


def build_private_sop_records() -> list[dict]:
    today = date.today().isoformat()
    records: list[dict] = []
    if not KNOWLEDGE_DIR.exists():
        return records
    for md in sorted(KNOWLEDGE_DIR.glob("*.md")):
        meta, raw = strip_frontmatter(md.read_text(encoding="utf-8"))
        title_match = re.search(r"^#\s+(.+)$", raw, re.MULTILINE)
        title = title_match.group(1).strip() if title_match else meta.get("name", md.stem)
        playbook_id = meta.get("playbook_id", md.stem)
        blocks = re.split(r"\n(?=##\s+)", raw)
        for idx, blk in enumerate(blocks):
            clean = re.sub(r"[#*`|]+", " ", blk)
            clean = re.sub(r"\s+", " ", clean).strip()
            if len(clean) < 40:
                continue
            for c_idx, piece in enumerate(chunk_text(clean)):
                records.append(
                    {
                        "_id": make_id("internal-sops", f"{md.name}#b{idx}-{c_idx}"),
                        "text": f"{title}: {piece}",
                        "url": f"knowledge/{md.name}",
                        "title": title,
                        "playbook_id": playbook_id,
                        "section": f"Section {idx + 1}",
                        "category": "sop",
                        "metro": "Statewide",
                        "updated": today,
                    }
                )
    return records


def build_project_memory_records() -> list[dict]:
    """Index Superpowers specs, implementation plans, and workspace governance into project-memory."""
    today = date.today().isoformat()
    records: list[dict] = []
    targets: list[Path] = []
    sp_dir = ROOT / "docs" / "superpowers"
    if sp_dir.exists():
        targets.extend(sorted(sp_dir.rglob("*.md")))
    for gov in ("GEMINI.md", "AGENTS.md"):
        p = ROOT / gov
        if p.exists():
            targets.append(p)
    for md in targets:
        rel = md.relative_to(ROOT).as_posix()
        meta, raw = strip_frontmatter(md.read_text(encoding="utf-8"))
        title_match = re.search(r"^#\s+(.+)$", raw, re.MULTILINE)
        title = title_match.group(1).strip() if title_match else meta.get("title", md.stem)
        blocks = re.split(r"\n(?=##\s+)", raw)
        for idx, blk in enumerate(blocks):
            clean = re.sub(r"[#*`|]+", " ", blk)
            clean = re.sub(r"\s+", " ", clean).strip()
            if len(clean) < 40:
                continue
            for c_idx, piece in enumerate(chunk_text(clean)):
                records.append(
                    {
                        "_id": make_id("project-memory", f"{rel}#b{idx}-{c_idx}"),
                        "text": f"{title}: {piece}",
                        "url": rel,
                        "title": title,
                        "section": f"Section {idx + 1}",
                        "category": "memory",
                        "metro": "Statewide",
                        "updated": today,
                    }
                )
    return records


def pinecone_request(url: str, api_key: str, method: str = "GET", body: bytes | None = None, content_type: str = "application/json") -> dict:
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("Api-Key", api_key)
    req.add_header("X-Pinecone-API-Version", PINECONE_API_VERSION)
    if body is not None:
        req.add_header("Content-Type", content_type)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw.strip() else {"status": resp.status}
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Pinecone HTTP {e.code}: {detail}") from e


def create_index(api_key: str, index_name: str, cloud: str, region: str) -> None:
    payload = {
        "name": index_name,
        "cloud": cloud,
        "region": region,
        "embed": {
            "model": "llama-text-embed-v2",
            "field_map": {"text": "text"},
            "metric": "cosine",
        },
    }
    res = pinecone_request(
        "https://api.pinecone.io/indexes/create-for-model",
        api_key,
        method="POST",
        body=json.dumps(payload).encode("utf-8"),
    )
    print("Created Pinecone index:")
    print(json.dumps(res, indent=2))
    host = res.get("host")
    if host:
        print(f"\nAdd to .env and Cloudflare Pages Secrets:\n  PINECONE_INDEX_HOST=https://{host}")


def upsert_records(api_key: str, index_host: str, namespace: str, records: list[dict], batch_size: int = 80) -> None:
    base = index_host.rstrip("/")
    if not base.startswith("https://"):
        base = "https://" + base
    url = f"{base}/records/namespaces/{namespace}/upsert"
    total = 0
    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]
        ndjson = "\n".join(json.dumps(r, ensure_ascii=False) for r in batch).encode("utf-8")
        pinecone_request(url, api_key, method="POST", body=ndjson, content_type="application/x-ndjson")
        total += len(batch)
    print(f"Upserted {total} records into namespace '{namespace}'")


def local_query(query_text: str, top_k: int = 5) -> list[dict]:
    if not LOCAL_INDEX_PATH.exists():
        return []
    data = json.loads(LOCAL_INDEX_PATH.read_text(encoding="utf-8"))
    terms = [t for t in re.findall(r"[a-z0-9]+", query_text.lower()) if len(t) > 1]
    scored = []
    for entry in data.get("items", []):
        title_l = entry["title"].lower()
        body_l = entry["text"].lower()
        score = 0.0
        for t in terms:
            if t in title_l:
                score += 4.0
            if t in entry.get("metro", "").lower():
                score += 3.0
            score += min(3.0, body_l.count(t) * 0.8)
        if score > 0:
            scored.append((score, entry))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [{"score": round(s, 2), **e} for s, e in scored[:top_k]]


def main() -> int:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Sync TSBR knowledge to Pinecone & local search index")
    parser.add_argument("--dry-run", action="store_true", help="Parse chunks and rebuild assets/data/search-index.json only")
    parser.add_argument("--create-index", action="store_true", help="Provision serverless Pinecone index with integrated embeddings")
    parser.add_argument("--upsert", action="store_true", help="Upsert public-site and internal-sops records to Pinecone")
    parser.add_argument("--sync-memory", action="store_true", help="Also upsert docs/superpowers specs & plans into project-memory namespace")
    parser.add_argument("--query", type=str, default="", help="Test semantic search query")
    parser.add_argument("--namespace", type=str, default=os.environ.get("PINECONE_PUBLIC_NAMESPACE", "public-site"))
    parser.add_argument("--top-k", type=int, default=5)
    args = parser.parse_args()

    api_key = os.environ.get("PINECONE_API_KEY", "").strip()
    index_name = os.environ.get("PINECONE_INDEX_NAME", "tsbr-knowledge").strip()
    index_host = os.environ.get("PINECONE_INDEX_HOST", "").strip()
    cloud = os.environ.get("PINECONE_CLOUD", "aws").strip()
    region = os.environ.get("PINECONE_REGION", "us-east-1").strip()
    pub_ns = os.environ.get("PINECONE_PUBLIC_NAMESPACE", "public-site").strip()
    priv_ns = os.environ.get("PINECONE_PRIVATE_NAMESPACE", "internal-sops").strip()

    if args.create_index:
        if not api_key:
            print("ERROR: Set PINECONE_API_KEY in your environment or .env first.", file=sys.stderr)
            return 1
        create_index(api_key, index_name, cloud, region)
        return 0

    if args.query:
        if api_key and index_host:
            base = index_host.rstrip("/")
            if not base.startswith("https://"):
                base = "https://" + base
            payload = {"query": {"inputs": {"text": args.query}, "top_k": args.top_k}}
            res = pinecone_request(
                f"{base}/records/namespaces/{args.namespace}/search",
                api_key,
                method="POST",
                body=json.dumps(payload).encode("utf-8"),
            )
            print(json.dumps(res, indent=2))
        else:
            print("Using local fallback search index (PINECONE_API_KEY / PINECONE_INDEX_HOST not set):")
            print(json.dumps(local_query(args.query, args.top_k), indent=2))
        return 0

    pub_records, local_entries = build_public_records()
    priv_records = build_private_sop_records()
    mem_records = build_project_memory_records() if args.sync_memory else []

    # Always write public-only local fallback search index
    LOCAL_INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)
    LOCAL_INDEX_PATH.write_text(
        json.dumps(
            {
                "generated": date.today().isoformat(),
                "count": len(local_entries),
                "items": local_entries,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Wrote local public search index: {LOCAL_INDEX_PATH.relative_to(ROOT)} ({len(local_entries)} items)")
    print(
        f"Prepared Pinecone chunks -> public-site: {len(pub_records)} | internal-sops: {len(priv_records)}"
        + (f" | project-memory: {len(mem_records)}" if args.sync_memory else "")
    )

    if args.upsert and not args.dry_run:
        if not api_key or not index_host:
            print("ERROR: Set PINECONE_API_KEY and PINECONE_INDEX_HOST in your environment or .env before --upsert.", file=sys.stderr)
            return 1
        upsert_records(api_key, index_host, pub_ns, pub_records)
        if priv_records:
            upsert_records(api_key, index_host, priv_ns, priv_records)
        if args.sync_memory and mem_records:
            upsert_records(api_key, index_host, "project-memory", mem_records)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
