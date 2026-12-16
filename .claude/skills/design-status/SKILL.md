---
name: design-status
description: List the designs that were started and are not finished: an epic still Planned, a spec named in a build order with no file, a spec drafted but not reviewed, a review left halfway. Read-only. Manual only; run with /design-status.
argument-hint: "[--repo-root <path>] [--no-github]"
disable-model-invocation: true
allowed-tools: Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/design_status.py *)
---

# Design status

Run exactly this and print its output as it is, with nothing added: no summary, no advice, no questions. `$ARGUMENTS` is forwarded.

```bash
python3 ${CLAUDE_SKILL_DIR}/scripts/design_status.py $ARGUMENTS
```

It reads `docs/` and the branches, and `gh` for the issues (`--no-github` skips them, and then it cannot tell a drafted spec from a reviewed one). It writes nothing. `/design-spec` finishes a design and `/design-review` reviews a drafted spec.
