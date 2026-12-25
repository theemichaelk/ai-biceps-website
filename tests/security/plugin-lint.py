#!/usr/bin/env python3
"""TSBR Plugin Linter: validates plugins/ agents, skills, and preset teams."""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PLUGINS_DIR = ROOT / "plugins"
errors = []

if not PLUGINS_DIR.exists():
    print("FAIL: plugins/ directory missing")
    sys.exit(1)

agent_files = sorted(PLUGINS_DIR.glob("*/agents/*.md"))
team_files = sorted(PLUGINS_DIR.glob("*/commands/*.md"))
plugin_skills = sorted(PLUGINS_DIR.glob("*/skills/*/SKILL.md"))

if len(agent_files) < 9:
    errors.append(f"Expected >=9 agent personas in plugins/, found {len(agent_files)}")
if len(team_files) < 4:
    errors.append(f"Expected >=4 preset team commands in plugins/, found {len(team_files)}")

known_agents = set()
for af in agent_files:
    txt = af.read_text(encoding="utf-8")
    if len(txt.splitlines()) > 200:
        errors.append(f"Agent definition too bloated (>200 lines): {af.relative_to(ROOT)}")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", txt, re.DOTALL)
    if not m:
        errors.append(f"Missing YAML frontmatter: {af.relative_to(ROOT)}")
        continue
    fm = m.group(1)
    for req in ("agent_id:", "plugin:", "role:", "model_tier:", "description:"):
        if req not in fm:
            errors.append(f"{af.name} missing frontmatter field {req}")
    aid_m = re.search(r"^agent_id:\s*([a-z0-9-]+)", fm, re.MULTILINE)
    if aid_m:
        known_agents.add(aid_m.group(1))
    tier_m = re.search(r"^model_tier:\s*([a-z]+)", fm, re.MULTILINE)
    if tier_m and tier_m.group(1) not in ("fast", "deep"):
        errors.append(f"{af.name} invalid model_tier '{tier_m.group(1)}' (must be fast or deep)")

for tf in team_files:
    txt = tf.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", txt, re.DOTALL)
    if not m:
        errors.append(f"Team command missing YAML frontmatter: {tf.relative_to(ROOT)}")
        continue
    fm = m.group(1)
    for req in ("team_id:", "name:", "agents:", "description:"):
        if req not in fm:
            errors.append(f"{tf.name} missing frontmatter field {req}")
    ag_m = re.search(r"^agents:\s*\[([^\]]+)\]", fm, re.MULTILINE)
    if ag_m:
        for a in [x.strip() for x in ag_m.group(1).split(",") if x.strip()]:
            if a not in known_agents:
                errors.append(f"Team {tf.name} references unknown agent '{a}'")

for sf in plugin_skills:
    txt = sf.read_text(encoding="utf-8")
    if not re.match(r"^---\s*\n.*?name:.*?description:.*?\n---\s*\n", txt, re.DOTALL):
        errors.append(f"Plugin skill missing name/description frontmatter: {sf.relative_to(ROOT)}")

print(f"Plugin lint checked {len(agent_files)} agents, {len(team_files)} preset teams, {len(plugin_skills)} plugin skills.")
if errors:
    for e in errors:
        print("  FAIL:", e)
    sys.exit(1)
print("PLUGIN_LINT_PASSED")
