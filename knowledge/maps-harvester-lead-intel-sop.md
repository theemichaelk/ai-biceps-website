---
playbook_id: maps-harvester-lead-intel-sop
name: TSBR Map Pack Harvester, B2B Lead Scoring & Competitor Spam Defense SOP
triggers:
  - google maps harvester
  - map pack lead generation
  - 7x7 geo grid
  - competitor spam defense
  - unclaimed gbp prospects
target_phase: Discovery & Ongoing Pipeline
namespace: internal-sops
verification_checks:
  - Harvested CSV/JSON business records deduplicated by Place ID, CID, or normalized name+phone
  - Every prospect scored 0-100 across unclaimed status, missing website, rating below 4.3, review count below 25, and missing hours/email
  - Competitor Map Pack spam suspects flagged for keyword stuffing, duplicate phone/address, or excessive modifiers
  - Live remote worker URLs validated against SSRF private-IP and cloud metadata rules
  - Harvested market snapshots persisted to agency-maps-intel or tenant-<slug> Vector Brain namespace
---

# TSBR Map Pack Harvester, B2B Lead Scoring & Competitor Spam Defense SOP

## Purpose
Operationalizes real-world Google Maps and Google Business Profile (GBP) market extraction inside **TSBR Growth OS** to fuel three core revenue engines:
1. **B2B Commercial Prospecting**: Automatically identifies high-value Texas B2B companies with weak or unclaimed GBPs who urgently need Local Velocity or Multi-Metro Growth.
2. **Real-Data 15-Point Audits**: Replaces manual competitor estimation with verified Top-3 competitor ratings, review counts, primary/secondary categories, and website/citation gaps.
3. **Map Pack Spam Defense**: Flags keyword-stuffed competitor listings and duplicate virtual-office entries for structured Google Business Redressal reporting.

## TSBR B2B Prospect Opportunity Scoring Rubric (0–100)
- **+30 pts**: Unclaimed GBP listing (`claimed === false` or claim link present)
- **+25 pts**: Missing or broken website URL
- **+20 pts**: Low review volume (`reviewCount < 25`)
- **+15 pts**: Below-benchmark star rating (`rating > 0 && rating < 4.3`)
- **+10 pts**: Missing business hours, phone, or public contact email
- **Tier Classification**: `hot` (`>= 60`), `warm` (`35–59`), `established` (`< 35`)

## Competitor Map Pack Spam Heuristics
- Excessively long business title (`> 58` characters) or `>= 3` geo/service separators (`|`, `—`, `-`, `,`) indicating name keyword stuffing
- Duplicate phone number or exact street address shared across multiple listings in the same harvest batch
- Disproportionate review spike with missing website or unverified hours

## Interfaces
- Edge API: `GET/POST /api/saas/maps-intel` (`grid-plan`, `ingest`, `analyze-gaps`, `start-job`, `job-status`)
- Edge CLI Runner: `POST /api/saas/cli-exec` (`command: "maps"`) + Catalog `catalog texas-grid-templates`
- Automation Webhook: `POST /api/saas/webhooks` (`action: "inbound-trigger"`, `workflow: "ingest-maps"`) + outbound event `maps.harvested`
- CLI & Worker: `.\scripts\tsbr.ps1 maps grid|ingest|analyze|start|status` and `.\scripts\tsbr-maps-worker.ps1`
