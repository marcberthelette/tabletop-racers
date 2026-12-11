---
name: close-epic
description: Verify an epic is actually closable, move what lasts into docs/decisions/ and docs/current/, delete its plans and set it Complete. Manual invocation only — run with /close-epic <epic-number>.
argument-hint: "<epic-number, e.g. 01>"
disable-model-invocation: true
---

# Close Epic

**Manual invocation, or an unattended run assigned this epic.** Never triggers on its own — only via `/close-epic <epic-number>` or an assignment `close epic-XX`. `$ARGUMENTS` is the epic number (e.g. `01`, `02`).

**This is the only sanctioned way an epic's `**Status:**` line is set to Complete.** The exceptions are the repo owner editing the file by hand themselves and an unattended run assigned `close epic-XX` — never flip an epic's status as a side effect of finishing its last spec, outside this skill. If you're a Claude session that just finished an epic's work and you're tempted to mark it Complete yourself: don't. Tell the user to run `/close-epic`, unless you were assigned `close epic-XX` in an unattended run.

This skill does real reasoning at almost every step — reading specs, judging whether a decision is actually resolved, judging what is worth keeping. None of that is deterministic, and that's expected. Where you're unsure about something, say so in the output rather than silently picking the confident-sounding answer. If something in this epic contradicts or reverses a decision documented in an earlier epic, say that explicitly too — don't quietly let the newer text supersede the old without calling it out.

## 1. Resolve the target

Confirm `docs/epic-<NN>/` exists (zero-pad to two digits, e.g. `01`). If it doesn't, stop and say so — don't guess which epic was meant. If its `**Status:**` is already Complete, say so and stop.

## 2. Gate check

Read, in full: `docs/epic-<NN>/epic-<NN>.md`, `docs/epic-<NN>/decisions.md` if it exists, and every `docs/epic-<NN>/spec-<NN>-*.md`.

**An epic with no specs** (a review, an operations epic whose record is its decisions) closes on the same test, applied to its own document: its `## Specs` section must say so ("None" and why); an epic with no specs *and* no such statement is a blocker. Then A is met, B reads the epic doc's `Decisions`, `Open questions` and `Things to settle` sections as well as `decisions.md`, and C scans the epic doc for live-verification claims.

The epic may close only if **A and B** hold (and C has been put to the user):

- **A) Every spec is actually done.** Its `**Status:**` is `Complete` (or `Superseded`/`Dropped`, which count as finished), and every Definition of done item (Acceptance Criterion in older specs) is checked (`- [x]`) or struck through with a reason (`- ~~criterion~~ → not applicable: …`, `→ accepted: …`, `→ superseded by …`, `→ epic-NN`). A plain `- [ ]` in a Complete spec is a defect: report it as a blocker. A spec at `Built` names what it still owes after ` — `: that is the blocker. A status line with a caveat attached (e.g. "Complete except for one AC that can't be verified yet") is **not** unconditionally Complete — read the caveat and judge whether it's a real blocker or an already-accepted, documented limitation; say which you conclude and why.
- **B) No decision is left open.** A decision counts as resolved if it's either explicitly settled (a real answer is recorded, not just raised) or explicitly deferred to a **named future epic** (e.g. "revisit in epic-04"). A vague "we'll deal with this later" with no target epic does **not** count as resolved — it's still open. A spec explicitly moved to a named future spec/epic (e.g. `spec-01-09` → `spec-02-08`) counts as resolved via that deferral.

If either fails: stop. List every specific blocker — which spec, which unchecked AC, which open question, quoting the actual text — and ask the user how they want to resolve each one (resolve it now, or explicitly defer it to a named future epic). Do not soften this into a warning and continue anyway.

**C) Surface every claim of human/live verification that hasn't actually been done live — always, as its own explicit checklist, never silently resolved.** While reading each spec for A) and B), separately watch for any language claiming or implying real human/browser verification: "verified live," "confirmed in a browser," "eyes-on," an Acceptance Criterion about live/E2E behavior, or (the common failure mode) a caveat admitting the opposite — tests pass and the dev server compiles, but nobody actually looked at it running as a logged-in user. Collect every such item into one list, spec by spec, and put that list in front of the user explicitly, even if A) and B) both pass and nothing here is a hard blocker to closing. Do not resolve these yourself by citing existing test/API evidence as if it were equivalent to live verification — it isn't, and deciding it's "close enough" is exactly the shortcut this step exists to prevent. For each item, ask whether the user wants it: (a) actually verified live now (you can drive a real browser session against the real running app if one is available — do it, don't simulate it), (b) explicitly accepted as a documented, permanent limitation, or (c) deferred to a named future epic. Only write the outcome back into the spec once one of those three has actually happened.

**Unattended run (cannot ask the user):** set `Complete` only if A and B pass and every item in C is already answered in the repo. Otherwise write each blocker and each unanswered live check as a C topic in the run log, leave the status unchanged, and leave the flip to the user running `/close-epic`. Never resolve a live check by citing test evidence.

## 3. End-of-epic cleanup

1. **Decisions that outlive the epic** go to `docs/decisions/agent.md`, one line each: `A-N`, date, what, why, how to undo. Never edit `docs/decisions/owner.md`; list in the report any decision the owner may want to put there. Leave an older epic's `decisions.md` as it is.
2. **How the system works now** goes to `docs/current/`, one file per capability, only for the areas this epic touched. Correct or delete what the epic made stale.
3. **Delete the plans:** every `## Plan` section and separate plan file of this epic, after 1 and 2 have taken what lasts from them.

Follow `docs/shared/docs-convention.md` and run `python3 docs/shared/docs_check.py docs`.

## 4. Flip status

Set `docs/epic-<NN>/epic-<NN>.md`'s `**Status:**` and `status` property to Complete. State current status plainly, with no reopen/close narrative: that history is in git.

## 5. Refresh project-status.html

Run `python3 .claude/skills/project-status/scripts/generate_report.py`.

## 6. Report back

Plainly: the gate-check result (pass, or what blocked it), the files written, updated or deleted, and any decision for the owner. The changes go on a branch and through a normal pull request.
