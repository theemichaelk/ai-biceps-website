---
name: tsbr-seo-content-silo
description: Use when adding or updating Texas metro landing pages, B2B case studies, FAQs, or pillar blog articles in _content.py to enforce AEO answer-first blocks, valid JSON-LD schema, and TSBR Vector Brain search indexing.
---

# TSBR SEO Content Silo Skill

## When to Use
Invoke when authoring a new Texas city page, service page, case study, FAQ entry, or blog article.

## Content & AEO Checklist
1. Every new page must include an **answer-first `.aeo-answer` summary** (40–65 words) directly addressing the buyer's Texas B2B search query.
2. Include authentic Texas commercial/industrial specificity (metro corridors, B2B procurement intent, verified NAP `518 Brynmawr Ct, Arlington, TX 76014`, `(682) 358-3942`).
3. Ensure JSON-LD (`LocalBusiness`, `Service`, `FAQPage`, `BlogPosting`, `BreadcrumbList`) parses cleanly via `tests/security/static-integrity.py`.
4. Blog articles must output as `blog/<slug>.html` (never extensionless files) and be registered in `_build.py` sitemap generation.
5. After running `python _build.py`, run `python scripts/sync-knowledge.py --upsert` so the new page is immediately searchable in `/api/search` and `/api/ask`.
