---
playbook_id: ranking-drop-debugger
name: TSBR 4-Phase Local SEO & Map Pack Ranking Drop Debugger
triggers:
  - ranking drop
  - map pack disappeared
  - gbp suspended
  - traffic decline
  - systematic debugging
target_phase: Emergency Triage & Recovery
namespace: internal-sops
verification_checks:
  - Root cause isolated across all 4 phases before applying profile edits
  - GBP compliance checked against Google Guidelines before reinstatement
  - Live HTML, canonical, robots, and JSON-LD verified after fix
---

# TSBR Internal SOP — 4-Phase Ranking Drop Debugger (Systematic Debugging)

**Owner:** Michael K. Kaswatuka (TSBR Enterprises)  
**Methodology:** TSBR Systematic 4-Phase Diagnostics (Never guess — trace root cause first)

## Phase 1: GBP Status, Filter & Suspension Check (Minutes 0–30)
- Confirm GBP verification status (Suspended, Soft-Suspended, Unverified, or Google-suggested edit accepted automatically).
- Check for **Possum / Proximity Filter**: did a competitor with the same primary category open or move into the same commercial office park/suite?
- Inspect recent profile edits (business name, primary category, address pin, service area radius, or website URL change) that triggered a re-verification or trust reset.

## Phase 2: NAP Consistency & Citation Drift Audit (Hours 1–4)
- Compare live GBP Name, Address, Phone, and Website URL character-for-character against the website footer, `LocalBusiness` JSON-LD, Data Axle, Neustar Localeze, BBB, and Apple Business Connect.
- Identify newly introduced tracking numbers without `sameAs`/secondary phone setup or duplicate legacy branch listings splitting authority.

## Phase 3: Website On-Page, Indexation & Schema Regression (Hours 4–12)
- Verify landing page returns HTTP `200`, is not blocked by `noindex` or `robots.txt`, and has a self-referencing `<link rel="canonical">`.
- Validate `LocalBusiness`, `Service`, and `FAQPage` JSON-LD parses with zero syntax errors.
- Check if a recent site redesign stripped the primary city + service H1, removed internal silo links, or broke Core Web Vitals / mobile layout.

## Phase 4: Competitor Velocity & Spam Delta (Hours 12–24)
- Compare 30-day review velocity, photo additions, and GBP post cadence against the top-3 Map Pack leaders in the target Texas corridor.
- Check whether new Map Pack entrants are using keyword-stuffed business names or fake virtual-office pins; prepare documented Google Business Redressal evidence when violations exist.
- Lock recovery verification criteria: re-run 7x7 geogrid scan at Day 7, Day 14, and Day 30.
