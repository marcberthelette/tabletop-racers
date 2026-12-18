---
name: design-status
description: List the designs that were started and are not finished: an epic still Planned, a spec named in a build order with no file, a spec drafted that no issue or pull request names yet, a review left halfway. Read-only. Manual only; run with /design-status.
argument-hint: "[--repo-root <path>] [--no-github]"
disable-model-invocation: true
allowed-tools: Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/design_status.py *)
---

# Design status

Run exactly this and print its output as it is, with nothing added: no summary, no advice, no questions. `$ARGUMENTS` is forwarded.

```bash
python3 ${CLAUDE_SKILL_DIR}/scripts/design_status.py $ARGUMENTS
```

It reads `docs/`, the branches, and `gh` for issues and pull requests. A drafted spec is listed only if it is as recent as the newest `Built` or `Complete` spec; older ones are only counted, because their status is probably stale. Without `gh` (or with `--no-github`) it lists no drafted spec and says so. It writes nothing. `/design-epic` finishes a design and `/design-review` reviews a drafted spec.
