#!/usr/bin/env python3
"""TSBR Skill & Playbook Linter: validates YAML frontmatter and concise size."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
errors = []

skill_files = sorted((ROOT / ".agents" / "skills").glob("*/SKILL.md")) if (ROOT / ".agents" / "skills").exists() else []
if len(skill_files) < 5:
    errors.append(f"Expected >=5 project skills in .agents/skills/, found {len(skill_files)}")

for sf in skill_files:
    txt = sf.read_text(encoding="utf-8")
    lines = txt.splitlines()
    if len(lines) > 350:
        errors.append(f"Skill too large ({len(lines)} lines): {sf.relative_to(ROOT)}")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", txt, re.DOTALL)
    if not m:
        errors.append(f"Missing YAML frontmatter: {sf.relative_to(ROOT)}")
        continue
    fm = m.group(1)
    if "name:" not in fm or "description:" not in fm:
        errors.append(f"Skill frontmatter must define name and description: {sf.relative_to(ROOT)}")

playbook_files = sorted((ROOT / "knowledge").glob("*.md")) if (ROOT / "knowledge").exists() else []
if len(playbook_files) < 5:
    errors.append(f"Expected >=5 playbooks in knowledge/, found {len(playbook_files)}")

for pf in playbook_files:
    txt = pf.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", txt, re.DOTALL)
    if not m:
        errors.append(f"Playbook missing YAML frontmatter: {pf.relative_to(ROOT)}")
        continue
    fm = m.group(1)
    for key in ("playbook_id:", "triggers:", "verification_checks:"):
        if key not in fm:
            errors.append(f"Playbook {pf.name} missing frontmatter key {key}")

print(f"Skill lint checked {len(skill_files)} project skills and {len(playbook_files)} playbooks.")
if errors:
    for e in errors:
        print("  FAIL:", e)
    sys.exit(1)
print("SKILL_LINT_PASSED")
