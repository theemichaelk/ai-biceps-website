---
name: tsbr-ui-ux-pro-max
description: Comprehensive UI/UX design intelligence, WCAG 2.2 AA accessibility, typography, contrast, touch-target, responsive layout, motion, and 7-phase Playwright design-review skill for TSBR Enterprises and TSBR Growth OS.
---

# TSBR UI/UX Pro Max Skill

## When to Use
Invoke whenever designing, building, refactoring, or auditing any user-facing interface inside `TSBRENTERPRISES LOCAL-website` — marketing pages (`_build.py`, `css/site.css`, `js/site.js`), SaaS Executive Admin Dashboard (`app/admin.html`), Client Billing (`app/billing.html`), or Growth OS modules (`app/*.html`, `app/app.css`, `app/app.js`).

## Local Offline Design Intelligence CLI
Zero external dependencies (Python 3 stdlib only, self-contained in `.agents/skills/tsbr-ui-ux-pro-max/`):
```powershell
# Generate a complete design system recommendation
python .agents/skills/tsbr-ui-ux-pro-max/scripts/search.py "B2B SaaS dark obsidian executive dashboard" --design-system -p "TSBR Growth OS"

# Query specific domains (ux, style, typography, color, landing, chart, icons, product)
python .agents/skills/tsbr-ui-ux-pro-max/scripts/search.py "focus not obscured sticky header" --domain ux
python .agents/skills/tsbr-ui-ux-pro-max/scripts/search.py "dark mode contrast surface" --domain style
python .agents/skills/tsbr-ui-ux-pro-max/scripts/search.py "form error summary validation" --domain ux
python .agents/skills/tsbr-ui-ux-pro-max/scripts/search.py "real-time analytics dashboard" --domain chart
```

## 10-Priority Rule Categories

| Priority | Category | Impact | Key Checks (Must Have) | Anti-Patterns (Avoid) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Accessibility (WCAG 2.2 AA)** | CRITICAL | Contrast ≥ 4.5:1 (body) / 3:1 (large & UI), Skip-to-main link, Visible 2px+ `:focus-visible` ring, `scroll-padding-top` so sticky headers never obscure focus, Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), Sequential `h1→h6`, `aria-label` on icon buttons, `aria-hidden="true"` on decorative icons, `role="alert"` / `aria-live` on errors | Removing focus outlines, Icon-only buttons without accessible names, Color-only status indicators, Sticky bars covering focused controls, Blocking password paste |
| 2 | **Touch & Interaction** | CRITICAL | Web pointer targets ≥ 24×24px (mobile tap targets ≥ 44×44px with ≥ 8px gap), `touch-action: manipulation` (zero 300ms tap delay), `cursor: pointer` on clickable controls, Distinct hover/active/disabled states, Loading feedback on async submits | Hover-only primary interactions, Unresponsive buttons during async fetches, Layout-shifting hover transforms |
| 3 | **Performance & Core Web Vitals** | HIGH | `loading="lazy"` on below-fold images, Explicit `width`/`height` or `aspect-ratio` (`CLS < 0.1`), `font-display: swap`, GPU-only animations (`transform`, `opacity`), Pause off-screen canvas/animations | Animating `width`/`height`/`top`/`left`, Unsized images causing CLS, Blocking third-party scripts |
| 4 | **Visual Style & Icon Discipline** | HIGH | Consistent inline SVG icon family (`stroke-width: 2`, crisp stroke alignment), Official TSBR brand assets, Semantic CSS custom properties, No emojis as structural UI icons | Emojis (`🚀`, `⚙️`) in navigation/buttons, Mixing flat & skeuomorphic styles, Arbitrary per-component hex overrides |
| 5 | **Layout & Responsive Reflow** | HIGH | `0px` horizontal overflow at `375px`, `390px`, `768px`, `1024px`, `1440px`; Use `100dvh` instead of rigid `100vh` on mobile shells; `min-width: 0` + `overflow-wrap: anywhere` on long tokens/URLs; Responsive table wrappers (`overflow-x: auto`); Consistent 4/8px spacing rhythm | Fixed-pixel containers overflowing mobile, Clipped badges/pills, `100vh` cropping mobile browser chrome |
| 6 | **Typography & Dark Mode Contrast** | MEDIUM | Base body `≥ 16px` (`1rem`), Line-height `1.5–1.7`, Readable prose measure (`max-inline-size: 65ch–75ch`), `text-wrap: balance` on display headings, `font-variant-numeric: tabular-nums` on KPIs/prices/tables, Muted dark-mode text ≥ 4.5:1 (`#a6a6ba`+ on `#040406` / `#0c0c12`) | Low-contrast `#666`/`#717184` body copy on obsidian backgrounds, Edge-to-edge prose paragraphs |
| 7 | **Motion & Reduced Motion** | MEDIUM | Honor `@media (prefers-reduced-motion: reduce)` across all CSS transitions, blobs, marquees, and canvas loops; Context-aware durations; Decelerate on enter, accelerate on exit | Unstoppable auto-scroll/marquee with no pause-on-hover/focus, Ignoring reduced-motion preferences |
| 8 | **Forms & Validation UX** | MEDIUM | Explicit `<label for="...">` on every input, Proper `type` (`email`, `url`, `tel`, `number`) & `autocomplete`, Clear required indicators (`*`), Inline validation & `role="alert"` error banners, `aria-busy` / disabled submit button during network calls | Placeholder-only labels, Silent form failures, Double submissions |
| 9 | **Navigation & Deep Linking** | HIGH | `scroll-behavior: smooth` (disabled under reduced-motion), Clear active nav indicator (`aria-current="page"`), Consistent help/CTA placement, Predictable `Escape` closing for modals/drawers/popovers, Deep-linked tabs/plans via URL params | Broken back button, Missing active indicators, Keyboard-trapped drawers |
| 10 | **Charts & Data Visualization** | LOW | Legends + hover/keyboard tooltips, Tabular fallback view (`Chart / Table` toggle), Accessible high-contrast strokes, Non-overlapping axis ticks, Tabular numerals | Color-only deltas without `+`/`−` and `↗`/`↘` arrows, Colliding X-axis labels |

## 7-Phase Evidence-Based Design Review Workflow
Before calling any UI/UX work complete:
1. **Setup**: Open target pages in Playwright at `1440×900`, check console/page/network errors (`0` allowed).
2. **Interaction Flows**: Test primary buttons, tabs, modals, drawers, forms (valid & invalid), keyboard shortcuts (`/` search, `Escape` close, arrow stepping).
3. **Responsiveness**: Verify `375px`/`390px` (mobile), `768px` (tablet), and `1440px` (desktop) — `0px` horizontal overflow, mobile targets `≥ 44px`, readable font sizes.
4. **Visual Polish**: Inspect rendered screenshots directly (`read_file`) for alignment, spacing rhythm, typography hierarchy, contrast, and token consistency.
5. **Accessibility (WCAG 2.2 AA)**: Verify skip-to-content link, `:focus-visible` rings, `scroll-padding-top`, heading order, form labels, `alt` attributes, and `prefers-reduced-motion`.
6. **Edge Cases**: Verify empty states, long URLs/client names (`overflow-wrap: anywhere`), loading states, and mobile drawer scroll containment (`overscroll-behavior: contain`).
7. **Verification Gate**: Run `.\scripts\run-all-tests.ps1 -IncludePlaywright` and confirm `ALL VERIFICATION GATES PASSED`.
