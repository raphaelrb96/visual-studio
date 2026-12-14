---
name: skill-creator-studio
description: >-
  Standardizes creating, auditing, and registering new modular Antigravity skills inside .agents/skills/<name>/SKILL.md with valid YAML frontmatter, progressive disclosure, helper scripts, and context-budget discipline. Use when expanding the studio with new capabilities or workflows.
---

# Skill Creator Studio

Creates clean, modular, discoverable Antigravity skills in `.agents/skills/<skill-name>/`.

## Rules
1. Directory path: `.agents/skills/<lowercase-hyphenated-name>/SKILL.md`.
2. YAML frontmatter MUST include `name` (lowercase hyphenated) and a crisp third-person `description` stating **what** it does and **when** to trigger it.
3. Keep `SKILL.md` concise (< 120 lines); move bulky schemas/docs to `references/` or `resources/` and complex shell steps to `scripts/*.js` (Node.js preferred on Windows).
4. Always include a concrete verification command at the end of the workflow.
