---
name: add-idea
description: "Add one or more ideas to docs/ideas.md from a session with no context: check each against the ideas, epics, specs and current docs, add it only if it is new, then one pull request, merged when green. Manual only; run with /add-idea <the idea, in your own words>."
argument-hint: "<the idea(s), in your own words>"
disable-model-invocation: true
---

# Add an idea

The rules in `docs/shared/agent-rules.md` apply, "Who merges" included. `$ARGUMENTS` is the idea, in the owner's words; several ideas are fine (a list, or separate sentences). Use `gh api` (REST) for GitHub. Ask nothing: the owner has no context to give. Empty `$ARGUMENTS`: say "Give me the idea: /add-idea <idea>" and stop.

## 1. Check each idea
Read `docs/ideas.md`, every epic file and spec heading under `docs/epic-*/` (status included), `docs/current/`, `docs/decisions/` and the titles of open issues and pull requests (`gh api -X GET "repos/{owner}/{repo}/issues?state=open&per_page=100"`). Decide for each idea, the first that fits:
1. **Already an idea:** a line of `docs/ideas.md` says the same thing. Add nothing.
2. **Already designed or built:** an epic, a spec, an issue or `docs/current/` covers it. Add nothing; name the file or issue. If only part is covered, treat the rest as step 3 or 4.
3. **Extends a line:** it is the same subject as one line and adds to it. Rewrite that line to hold both.
4. **New:** add one line at the end.

The same words do not make two ideas the same: compare what the idea would do for the user. When unsure between 3 and 4, add a new line and name the nearest one in the pull request. An idea that contradicts `docs/decisions/owner.md` is still added: say which decision in the pull request, and never edit that file.

Line format, as the file says: the idea, and why it might matter, in one line, in the owner's words. Give a reason only if the owner gave one; never invent it. Keep the owner's wording and tidy only spelling and length.

If nothing is added or rewritten, report each idea and why, open no pull request, and stop.

## 2. Land
1. From the latest default branch, create `idea/<two or three words>`; if it exists, add a number. Edit only `docs/ideas.md`: the lines, and `updated:` to today. Remove the "None yet." line when the first idea goes in. Run `python3 docs/shared/docs_check.py docs`.
2. Commit, push and open one pull request to the default branch: `gh api -X POST repos/{owner}/{repo}/pulls`. Body: for each idea, "added", "extended <the line>" or "not added: <why>".
3. Wait for the `check` and `guard` runs of the head commit: run `bash scripts/wait-checks.sh {sha}` once, in the background, and do nothing until it exits: it waits for both and prints one line, and every poll or extra GitHub call of yours re-reads this whole conversation. Exit 0 is green; 1 is a run that is not green (the line says which); 2 is still unfinished after 20 minutes. A run that is missing is not green.
4. Merge only when both are green and there is no `guarded` label, read after they finished. Running this skill is the owner asking. Squash: `gh api -X PUT repos/{owner}/{repo}/pulls/{n}/merge -f merge_method=squash -f sha={sha}`. A check that fails because of the idea file: fix it once, then leave the pull request open and say why.
5. Otherwise leave it open and say why.

Finish with one line per idea (added, extended, or not added and why) and the pull request, merged or not.

## Never
Edit any file but `docs/ideas.md`; ask the owner a question; design, spec or file an issue for an idea; edit `docs/decisions/owner.md`; merge a `guarded` pull request.
