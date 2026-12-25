---
playbook_id: ai-overview-playbook
name: Google AI Overviews & Generative Engine Optimization (GEO)
triggers:
  - ai overviews
  - generative engine optimization
  - chatgpt perplexity citations
  - entity authority schema
target_phase: Days 15-90
namespace: internal-sops
verification_checks:
  - Unified @id JSON-LD graph connects Organization, LocalBusiness, Person, Service, FAQPage
  - 40-70 word answer-first AEO summary present under primary H1
  - SpeakableSpecification targets lead, AEO summary, and FAQ answers
  - Third-party reviews and directories corroborate website entity claims
---

# TSBR Internal Playbook — Google AI Overviews & Generative Engine Optimization (GEO)

**Owner:** Michael K. Kaswatuka (TSBR Enterprises)  
**Namespace:** `internal-sops`

## Core Principle
Texas B2B procurement officers, plant managers, and project directors increasingly ask Google AI Overviews, ChatGPT, and Perplexity to shortlist commercial vendors before clicking traditional blue links. To be cited by name, a business must establish unambiguous **entity authority** and **corroborated third-party proof**.

## 4 Pillars of TSBR AI Overview Engineering
1. **Unambiguous Entity Graph:** Connect `Organization`, `LocalBusiness`, `Person` (founder/principals), `Service`, and `FAQPage` via unified `@id` JSON-LD graphs with consistent NAP and `areaServed` across Texas metros.
2. **Answer-First Content Architecture (AEO):** Place concise, fact-dense 40–70 word summary blocks (`.aeo-answer`) and Speakable schema directly under H1 headings so generative models can extract clean, authoritative vendor descriptions.
3. **Corroborating Citations & Reviews:** LLMs cross-verify website claims against Google Business Profile reviews, industry directories, regional press, and case study metrics. Review velocity and consistent third-party mentions directly improve citation probability.
4. **Metro-Specific Commercial Proof:** Document named Texas industrial corridors (Great Southwest Industrial, Houston Energy Corridor, I-35 Austin Tech Belt, Loop 1604 San Antonio) with concrete metrics (`+620% quote requests`, `4.3x lead lift`, `Top-3 AI citations in 75 days`).
