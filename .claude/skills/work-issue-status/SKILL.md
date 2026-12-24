---
name: work-issue-status
description: List the open issues in the order `/work-issue` takes them, with the suggested model, effort and size, and whether work has started. Read-only. Manual only; run with /work-issue-status.
argument-hint: "[--repo-root <path>]"
disable-model-invocation: true
allowed-tools: Bash(python3 ${CLAUDE_SKILL_DIR}/scripts/work_issue_status.py *)
---

# Work issue status

Run exactly this and print its output as it is, with nothing added: no summary, no advice, no questions. `$ARGUMENTS` is forwarded.

```bash
python3 ${CLAUDE_SKILL_DIR}/scripts/work_issue_status.py $ARGUMENTS
```

Model, effort and size come from the issue's `## Suggested run`, which `/design-review` writes (`-` when there is none). Started means the issue is `in-progress`, an `auto/issue-NN-*` branch exists, or an open pull request closes it; `built` means it is built on its epic's branch and waits for the owner to merge that pull request. `next` is the issue `/work-issue` takes with no number: it ignores file overlap with open pull requests. It writes nothing.
