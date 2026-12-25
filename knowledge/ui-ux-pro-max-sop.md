---
playbook_id: ui-ux-pro-max-sop
name: TSBR UI/UX Pro Max Design Quality & WCAG 2.2 AA Governance SOP
triggers:
  - ui ux review
  - accessibility audit
  - wcag contrast focus
  - responsive mobile layout
  - design system polish
target_phase: Pre-Release Quality Gate
namespace: internal-sops
verification_checks:
  - Skip-to-main-content link present and keyboard-focusable on public site and SaaS portal
  - Normal and muted text meet WCAG 2.2 AA 4.5:1 contrast on #040406 obsidian and #0c0c12 surfaces
  - Sticky headers use scroll-padding-top so focused elements are never obscured
  - Mobile touch targets meet >= 44x44px with touch-action manipulation and 0px horizontal overflow
  - prefers-reduced-motion disables animations, marquees, smooth scroll, and canvas motion cleanly
---

# TSBR UI/UX Pro Max Design Quality & WCAG 2.2 AA Governance SOP

## Purpose
Enforces enterprise-grade visual craft, WCAG 2.2 AA accessibility, responsive ergonomics, and performance discipline across all 33 TSBR Enterprises marketing pages and all 7 TSBR Growth OS SaaS screens.

## Mandatory Pre-Release UI/UX Checks
1. **Accessibility (CRITICAL)**:
   - Skip-to-main-content link (`#main-content`) visible on `:focus-visible`.
   - High-contrast 2px crimson/white `:focus-visible` outlines on every interactive link, button, input, select, tab, and modal control.
   - `scroll-padding-top` matching sticky header height (`84px` public site, `72px` SaaS portal) so anchor jumps and keyboard tabbing never get hidden under fixed navbars.
   - Dark-mode muted text contrast >= 4.5:1 (`#a8a8bc`+ against `#040406` / `#0c0c12` surfaces).
   - `role="alert"` on all form error banners and `aria-live="polite"` on async output containers.
2. **Touch, Mobile & Viewport Ergonomics (CRITICAL)**:
   - `touch-action: manipulation` on all interactive buttons, links, tabs, and inputs to eliminate mobile tap delay.
   - `100dvh` dynamic viewport height (with `100vh` fallback) on full-screen app shells (`body.admin-shell-active`, `.exec-shell`) so mobile browser address bars never clip content.
   - Minimum `44px` hit areas on mobile nav buttons, modal closes, range switchers, and filter chips, with `>= 8px` spacing.
   - `0px` horizontal scroll at `375px`, `390px`, `768px`, and `1440px`; `overflow-wrap: anywhere` on long tokens, URLs, and code pills.
3. **Typography, Media & Motion Discipline (HIGH)**:
   - `text-wrap: balance` on display headings (`h1`, `h2`), readable prose measures (`max-width: 68ch`), and `font-variant-numeric: tabular-nums` on all KPIs, pricing cards, charts, and invoice ledgers.
   - Pause-on-hover and pause-on-focus-within for continuous marquees, plus full `@media (prefers-reduced-motion: reduce)` stop rules.
   - Explicit `width`/`height` attributes and `loading="lazy"` on below-fold images to keep `CLS < 0.1`.
   - Zero emojis as structural navigation/action icons — crisp inline SVGs only with `aria-hidden="true"`.
