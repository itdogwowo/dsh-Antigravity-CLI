---
name: antigravity-hybrid
description: 'Coordinate DSH main model with Antigravity Pro/Flash subagents (`subagent_antigravity_pro`, `subagent_antigravity_flash`). 中文觸發：混合模式、高低模型分工、Antigravity 委派、卡關升級 Pro、審查 diff。'
---

# Antigravity Hybrid Mode (DSH + Antigravity)

Use this skill to collaborate effectively between the DSH main model and the Antigravity CLI subagent tools (`subagent_antigravity_pro`, `subagent_antigravity_flash`, and `subagent_antigravity`).

## Core Strategy: Split by Thinking Density, Not Guesswork

Keep the **high-intelligence model (`subagent_antigravity_pro`)** at the high-leverage start and end of non-trivial tasks, and keep the **cost-effective model (DSH main loop / `subagent_antigravity_flash`)** handling the bulk of execution.

| Task Type | Who Should Handle It | Why |
| :--- | :--- | :--- |
| Architecture design, trade-offs, cross-module planning | `subagent_antigravity_pro` | One good plan prevents expensive rework |
| Hard root-cause debugging after 2 failed fixes | `subagent_antigravity_pro` | Stops cheap loops (2-Try Escalation Rule) |
| Final `git diff` review (bugs, edge cases, security) | `subagent_antigravity_pro` | Small input, highest quality return |
| Reading files, straightforward edits, tests, lint/build | DSH main model | Fastest, shares full session context |
| Independent log/file summarization or parallel batch subtasks | `subagent_antigravity_flash` | Compresses context and runs in parallel |
| Trivial single-file edits (< 3 min) | DSH main model directly | Avoid delegation overhead |

## 4-Step Hybrid Workflow

1. **Plan (`subagent_antigravity_pro`)**: For multi-file or ambiguous tasks, ask Pro to inspect the key files and produce concrete, atomic steps with exact file paths, interface contracts, edge cases, and verification commands.
2. **Execute (DSH main model / `subagent_antigravity_flash`)**: Apply the edits step-by-step, run builds/tests, and fix straightforward syntax or type errors. Parallelize independent read-only exploration or summaries with Flash.
3. **2-Try Escalation Rule (`subagent_antigravity_pro`)**: If the same bug or test failure resists 2 fix attempts, STOP retrying blindly. Send the concise error log plus `git diff` to Pro for root-cause diagnosis, then resume execution.
4. **Review (`subagent_antigravity_pro`)**: After tests pass on significant changes, ask Pro to review `git diff` for subtle regressions, missing edge cases, or security risks.

## Writing High-Success Delegation Prompts

Each `subagent_antigravity*` call starts a **fresh, one-shot** `agy` conversation in the session workspace with **no parent chat history** and a **20,000-character limit**.

- **Be self-contained**: Include the goal, constraints, exact file paths, expected output format, and whether the child should edit files or only report findings.
- **Pass paths, not huge dumps**: Never paste giant logs or whole source files; tell Antigravity which file paths to inspect.
- **Prefer narrow, verifiable asks**: e.g., *"Inspect `src/auth.ts` and `test/auth.test.ts` and list root causes of the refresh race. Do not edit files."*
- **Wait for completion notices cleanly**: Do not poll or sleep after launching a subagent.

## Mode Quick Reference (`/agy`)

Users can toggle **DSH main model ⇄ Google Antigravity CLI** routing anytime via `/agy` or the composer toolbar pill:
- `/agy auto` — **DSH + Antigravity Auto** (DSH executes daily work; Plan / 2-Try Escalate / Review → Antigravity Pro)
- `/agy pro-first` — **Antigravity Plan → DSH Build → Review**
- `/agy fast` — **DSH First / Save AGY Quota** (escalate to Pro only when stuck after 2 tries)
- `/agy off` — Manual delegation only (zero injected routing context)
- `/agy pro <model|clear>` / `/agy flash <model|clear>` — Override **Antigravity CLI** delegate models only (never changes the DSH main model)
