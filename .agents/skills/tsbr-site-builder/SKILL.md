---
name: tsbr-site-builder
description: Use when editing TSBR website templates, styles, scripts, favicons, or content in _build.py, _content.py, _content_extra.py, css/site.css, or js/site.js to rebuild all HTML pages safely without drift.
---

# TSBR Site Builder Skill

## When to Use
Invoke before modifying any marketing page, navigation bar, footer, theme CSS, favicon suite, or shared JS inside `TSBRENTERPRISES LOCAL-website`.

## Rules
1. **Never hand-edit generated `.html` files** in the root or `blog/` directories — edit `_build.py`, `_content.py`, `_content_extra.py`, or `_config.py` instead.
2. **Bump `BUILD_VERSION`** in `_build.py` whenever `css/site.css`, `js/site.js`, or `assets/icons/*` changes so browsers bust cache cleanly.
3. Preserve the **TSBR Obsidian Architectural Kinetic Morph Theme** (`#040406` pitch obsidian, `#e11d2e` TSBR crimson, `#ffffff` high-contrast foreground, `Manrope` / `Urbanist` / `Inter`, official TSBR logo in `assets/icons/logo.png`, multi-res circular emblem favicons, and **Ask US** advisor branding).
4. Preserve `0px` horizontal overflow at `390px` mobile and `1440px` desktop widths and zero UTF-8 mojibake.

## Required Procedure
1. Make edits in `_build.py` / `_content.py` / `css/site.css` / `js/site.js`.
2. Run `python _build.py` and verify all 36 files write cleanly.
3. Run `node --check js/site.js` and `python -m py_compile _build.py _content.py _content_extra.py _config.py`.
4. Run `python scripts/sync-knowledge.py --dry-run` to refresh `assets/data/search-index.json`.
5. Run `.\scripts\run-all-tests.ps1` before finishing.
