---
name: design-review
description: "Review a draft spec in a fresh agent with no context, then file a `feature` + `ready` GitHub issue if nothing that meets the decision rule is open. Manual only; run with /design-review <spec path>."
argument-hint: "<path to the draft spec>"
disable-model-invocation: true
---

# Design review

The rules in `docs/shared/agent-rules.md` apply. `$ARGUMENTS` is the path of the draft spec.

## 1. Find the prompt
Confirm the file exists and has `type: spec`. Take the fenced prompt from `docs/design-review.md`; do not reword it.

## 2. Review in a fresh agent
Start one agent with the Agent tool, `subagent_type: general-purpose` (never `fork`, which inherits this conversation). Its prompt is the fenced prompt with `<path>` filled in and nothing else.

If you cannot start one, stop and tell the owner to paste the prompt into a new session. Never review the spec in this session.

## 3. Report
Give the owner the agent's answer as it came. Edit nothing. If the count is above zero, say the answers go into the spec and `/design-review` runs again. File nothing and stop.

## 4. Nothing open: file the issue
Use `gh api` (REST).
1. The repository is the one from `git remote get-url origin`.
2. One issue per spec: `gh api -X GET search/issues -f q='repo:{owner}/{repo} is:issue "<spec file name>"'`. If one exists, open or closed, link it and file nothing.
3. Title: the spec's heading without "Spec NN-MM:". Body: a link to the spec on the default branch if `git ls-tree origin/<default> -- <path>` shows the same content there, otherwise the spec's full text. Labels: `feature` and `ready`.
4. Create it with `gh api -X POST repos/{owner}/{repo}/issues --input <file>` and report its link.

## Never
Edit any file, file while a question is open, or file outside this repository.
