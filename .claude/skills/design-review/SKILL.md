---
name: design-review
description: "Review a draft spec in rounds: a fresh agent with no context asks, the owner answers, the answers go into the spec, and a new fresh agent reviews again until nothing is open. Then a verdict (model, effort, size), one pull request, merged unless `guarded`, and a `feature` + `ready` GitHub issue. Also reviews a whole design in one pull request. Manual only, except as the last step of /design-epic; run with /design-review [spec path]; with none it takes the next spec."
argument-hint: "[path to the draft spec]"
disable-model-invocation: true
---

# Design review

The rules in `docs/shared/agent-rules.md` apply, "Who merges" included. `$ARGUMENTS` is the path of the draft spec, or empty. Use `gh api` (REST) for GitHub.

Only the owner starts this skill. The one exception: the last step of `/design-epic`, which reads this file and follows "A whole design".

## 0. Pick, when no path is given
1. A `design/` branch on the remote or locally with no merged pull request is a review left halfway: continue the lowest. `design/epic-NN` continues as "A whole design".
2. Otherwise the specs on the default branch that have a `**Reviewed:**` line and no issue (the search in step 4): their pull request was merged by the owner, so file them (step 4) without reviewing again.
3. Otherwise the lowest spec, by epic then spec number, with status `Specified` and no issue.
4. None: say "Nothing left to review" and that `/design-epic` designs the next feature, then stop.

Say which spec you picked and why.

The reviewer challenges the spec's `## Contract` first (is it exact enough to build against alone, does it match the spec on the other side, is more than one deliverable hiding in it), then the rest. A contract question meets the decision rule only when the change breaks an existing contract.

This session runs the rounds and writes down the answers. It never reviews the spec itself: every review is a new fresh agent, so each one reads the spec as it now stands, with no memory of earlier rounds.

## 1. Start
1. Confirm the file exists and has `type: spec`. Take the fenced prompt from `docs/design-review.md`; do not reword it.
2. If branch `design/<spec file name without .md>` exists, locally or on the remote, check it out and continue from it. Otherwise create it from the latest default branch. Uncommitted changes to the spec, its epic and `docs/decisions/agent.md` (what `/design-epic` leaves) come along and are its first commit; any other uncommitted change: stop and say so.

## 2. Round
1. **Review.** Start one new agent with the Agent tool, `subagent_type: general-purpose`. Never `fork`, which inherits this conversation, and never continue an earlier reviewer. Its prompt is the fenced prompt with `<path>` filled in and nothing else. If you cannot start one, stop and tell the owner to paste the prompt into a new session. Never review the spec in this session.
2. **Nothing open:** go to step 3, after the verdict below.
3. **Ask.** Give the owner the agent's answer as it came, headed with the round number. Then wait for the owner's answers.
4. **Write down.** Put each answer into the spec where it belongs (business rules, scenarios, out of scope) and add a row for it to the spec's `## Answered by the owner` table (number, question, answer), creating the table above `## Acceptance scenarios` if there is none. A question the owner leaves unanswered stays open. Add what the reviewer would decide itself, and the owner did not change, under the spec's `## Decided by the agent`, so the next reviewer reads it as decided. Record any other choice of your own in `docs/decisions/agent.md`. Update the spec's `updated:` date. Run `python3 docs/shared/docs_check.py docs`.
5. **Commit** on the branch, so a later session can continue. Push nothing yet.
6. Start the next round.

The owner ends the loop by saying so: go to step 3, and file no issue.

## Verdict
When nothing is open, tell the owner how to build the spec. Judge it in this session from the spec as it now stands, with no new agent: it is a sizing, not a review. The owner is on a regular plan and finds Sonnet at medium effort good for most work, so start there and move off it only for a reason you can name in the spec.

- **Model and effort** (how hard it is to get right):
  - Haiku, low: small and mechanical, every rule spelled out, and an existing pattern to copy (text, config, one more item like the existing ones).
  - Sonnet, medium: the default.
  - Sonnet, high: many interacting rules or tricky state, where a first attempt that is wrong is likely, and only when that part cannot be split out (below). Otherwise a run starts at medium and `/work-issue` escalates after a failed attempt.
  - Opus, medium: judgment the spec cannot pin down (a new structure across several systems, a subtle algorithm, a security design). Never higher than medium; prefer Sonnet, high when either would do.
- **Size** (how much has to be built): small (one area, up to 3 scenarios), medium (one or two areas, 4 to 8 scenarios), big (several systems or more than 8 scenarios). A big spec means `/design-epic` did not split by deliverable: say which deliverables it holds and propose the split; split only if the owner says so, as a new round.
- **Split the hard core.** When the reason for high or Opus is one hard part inside a bigger spec, propose that part as its own spec: first in the build order, with its own `## Contract`, so the rest builds against it at medium. The owner decides, as for big. When it cannot be cut out (the difficulty is how the rules interact, and a split would only blur the contract), say "cannot split: <reason>" in `Why model and effort` and keep the verdict. Never split only to lower the effort.

Give it in four lines, each judged on its own (a big feature can be mechanical, a small one hard):

```text
Model: Sonnet · Effort: medium · Size: medium
Why model and effort: <one line>
Why size: <one line>
Split: <for big, by deliverable; or the hard core when high or Opus is suggested>
```

It goes into the pull request body and, under `## Suggested run`, into the issue body. Record it in the spec too, under `**Status:**`, and commit: `**Reviewed:** YYYY-MM-DD · Model: Sonnet · Effort: medium · Size: medium`. A later session resumes and files from that line.

## 3. Land
Skip to step 4 if the branch has no commits. A branch with an open pull request gets no second one.
1. Run `python3 .github/guard.py`. Push the branch and open one pull request to the default branch: `gh api -X POST repos/{owner}/{repo}/pulls`. Body: the spec, the number of rounds, the questions answered, and the verdict.
2. If it meets "Who merges" and the guard cannot see it (architecture, money, personal data), add the label yourself: `gh api repos/{owner}/{repo}/issues/{n}/labels -f "labels[]=guarded"`, and say why.
3. Wait for the `check` and `guard` runs of the head commit to finish: run `bash scripts/wait-checks.sh {sha}` once, in the background, and do nothing until it exits: it waits for both and prints one line, and every poll or extra GitHub call of yours re-reads this whole conversation. Exit 0 is green; 1 is a run that is not green (the line says which); 2 is still unfinished after 20 minutes. A run that is missing is not green.
4. Merge only when both are green and there is no `guarded` label, read after they finished. Running this skill is the owner asking. Squash: `gh api -X PUT repos/{owner}/{repo}/pulls/{n}/merge -f merge_method=squash -f sha={sha}`.
5. Otherwise leave it open, say why, and stop: the issue waits until the owner merges and runs `/design-review` again.

If the owner ended the loop with questions still open, stop here.

## 4. File the issue
1. The repository is the one from `git remote get-url origin`.
2. A spec the owner asked for on a `bug` or `tweak` keeps that issue: link the spec from it and file nothing.
3. One issue per spec: `gh api -X GET search/issues -f q='repo:{owner}/{repo} is:issue "<spec file name>"'`. If one exists, open or closed, link it and file nothing.
4. Title: the spec's heading without "Spec NN-MM:". Body: a link to the spec on the default branch, then `## Suggested run` with the verdict. Labels: `feature` and `ready`. When the spec's epic file says `**Epic review:** pending`, on this branch or on the default branch (`git show origin/<default>:docs/epic-NN/epic-NN.md`), label it `feature` only: `/review-epic NN` adds `ready`. Say so.
5. Create it with `gh api -X POST repos/{owner}/{repo}/issues --input <file>` and report its link.

When the issue was held for the epic review and every spec of the epic now has its issue, say that `/review-epic NN` is next.

Finish with the number of rounds, the pull request and whether it merged, the issue, and the verdict.

## A whole design
The specs `/design-epic` wrote or reopened, reviewed one after another and landed in one pull request. Steps 1 to 4 apply, with these differences:
- **One branch, `design/epic-NN`.** Its first commit holds every file the design wrote; any other uncommitted change: stop and say so. A branch left from a merged design takes the default branch by merge and is used again.
- **Which specs:** those the branch changed that have no `**Reviewed:**` line, in build order. Start each one's rounds without waiting for a command; a spec with nothing open moves on to the next, not to step 3. The owner still answers the questions.
- **A review that changes an earlier spec's `## Contract`:** remove that spec's `**Reviewed:**` line and review it again.
- **A question the owner leaves open, or ends early:** push the branch, open no pull request, and stop. `/design-review` with no path carries on.
- **After the last spec:** one pull request (step 3), `guarded` when any spec needs it. Then file every spec's issue (step 4). No issue is filed before the merge. When the pull request is held, say to run `/design-review` after merging it.
- **Build nothing.** Finish by listing the issues, and the bugs and tweaks raised during the design and filed without `ready`; name `/review-epic NN` first when the epic says `**Epic review:** pending`; then ask for the go to build.

## Never
Review the spec in this session; edit any file but the specs under review and `docs/decisions/agent.md` (a whole design also commits what the design wrote); file while a question is open; merge a `guarded` pull request; file outside this repository.
