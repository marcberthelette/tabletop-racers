---
name: review-epic
description: "Review a whole epic across its specs, after each passed /design-review and before they are built: one fresh Opus agent looks for gaps, overlaps, mismatches between specs and a wrong build order. The owner's answers go into the specs, in one pull request. Manual only; run with /review-epic <NN>."
argument-hint: "<epic number, e.g. 02>"
disable-model-invocation: true
---

# Review an epic

The rules in `docs/shared/agent-rules.md` apply, "Who merges" included. `$ARGUMENTS` is the epic number. Use `gh api` (REST) for GitHub.

This session checks, asks and writes down the answers. It never reviews: the review is one new agent with no memory of the design. It looks only at what shows across specs; `/design-review` already reviewed each one.

## 1. Check
Start from the latest default branch.
1. `docs/epic-NN/epic-NN.md` must exist and its `## Specs` section (the heading may go on, as in `## Specs in this epic`) must link the specs in build order. Otherwise say so and stop.
2. `docs/epic-review.md` must exist. Otherwise say this project lacks the review prompt, and stop.
3. Every linked spec has a file, and its **issue**: one labelled `feature` whose body links that spec (`gh api -X GET search/issues -f q='repo:{owner}/{repo} is:issue "<spec file name>"'`). A spec that is `Built` or `Complete` needs no issue. Name everything missing and stop.
4. A spec is **read-only** when it is `Built` or `Complete`, or its issue is `built` or `in-progress` (on an epic branch the default branch can still show it as `Specified`).
5. **A pull request from `review/epic-NN` is open:** check out that branch and go to step 4. No new agent.
6. **The epic says `**Epic review:** done <date>`.** If its issues still lack `ready` and that review is merged, do step 5 only. Otherwise compare each spec with the review commit (`git log -S'**Epic review:** done' --format=%H -1 -- <epic file>`), ignoring status lines and Definition of done ticks, and count new specs. No change: say it was already reviewed and ask before running again.

## 2. Hold
Create or continue branch `review/epic-NN`. Remove `ready` from the epic's open issues that are not `built` or `in-progress`, `blocked` ones included (an owner's answer would restart them), so nothing is built during the review: `gh api -X DELETE repos/{owner}/{repo}/issues/{n}/labels/ready`. Say which.

## 3. Review and ask
1. Start one new agent with the Agent tool, `subagent_type: general-purpose`, `model: opus`. Never `fork`. Its prompt is the fenced prompt of `docs/epic-review.md` with `<NN>` filled in and nothing else. If you cannot start one, stop and tell the owner to paste the prompt into a new Opus session.
2. Give the owner its answer as it came, then wait. One round; another only when the owner asks.
3. Write only what the owner answered, into the specs it changes, with a row in each spec's `## Answered by the owner`. Never change a read-only spec: a fix to one becomes a new spec. An answer that changes an earlier owner answer says so. A missing piece becomes a new spec through `/design-epic`, never a section of another spec.
4. In the epic file, set `**Epic review:** done <date>` under `**Status:**`, and under `## Epic review` one line per change (or "No findings"). A question the owner left open: do not set `done`; commit what is answered and stop.
5. Run `python3 docs/shared/docs_check.py docs` and commit.

## 4. Land
1. Run `python3 .github/guard.py`, push and open one pull request to the default branch (`gh api -X POST repos/{owner}/{repo}/pulls`). Body: the epic, the findings and the answers. Label it `guarded` yourself when it meets "Who merges" and the guard cannot see it.
2. Run `bash scripts/wait-checks.sh {sha}` once, in the background, and do nothing until it exits.
3. Merge (squash) only when `check` and `guard` are green and there is no `guarded` label. Running this skill is the owner asking. Otherwise leave it open, say why and stop: after the owner merges, `/review-epic NN` releases the issues.

## 5. Release
Only once the review is on the default branch. Add `ready` to the epic's open `feature` issues whose body links one of its specs and that are not `built` or `in-progress` (a `blocked` one stays blocked). A spec with no issue yet goes through `/design-review`, which files it with `ready`.

Finish with the findings, the pull request and whether it merged, and which issues are `ready`.

## Never
Review in this session; change a read-only spec; write a fix the owner did not answer; merge a `guarded` pull request.
