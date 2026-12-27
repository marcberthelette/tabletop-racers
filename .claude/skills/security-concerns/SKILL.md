---
name: security-concerns
description: Read the project's overview and every epic's decisions/specs, derive high-level public-facing attack-vector concerns by tech-stack category, cross-reference each against what's actually decided/built to judge coverage, ask the user for a disposition on anything uncovered, and write/update docs/security_concerns.html. Manual invocation only — run with /security-concerns.
disable-model-invocation: true
---

# Security Concerns

**Manual invocation only.** Never triggers automatically — only via `/security-concerns`.

This is a standing awareness document, not a vulnerability scanner. It answers "for a stack shaped like this (language/framework/datastore choices), what are the known categories of attack a public-facing deployment has to reckon with, and has this project actually thought about each one" — not "does dependency X have CVE-Y." Framework/library version-specific CVE and static-code analysis are a different tool's job; don't attempt either here.

This skill does real reasoning at almost every step — judging whether a concern is actually relevant to this stack, judging whether a decision genuinely covers it, judging whether an uncovered concern is a live risk right now versus theoretical. None of that is deterministic. Where you're unsure, say so in the output rather than picking the confident-sounding answer.

## 0. Read the existing document first, if one exists

Check `docs/security_concerns.html`. If present, read it in full before doing anything else — every category, every concern row, every owner note/disposition already recorded. This run's job is to **update**, not replace: carry forward every existing row's category, coverage judgment, and owner note unchanged unless something genuinely changed for that specific concern (a new spec now addresses it, a decision reversed prior coverage, the owner's note is now stale). If you change an existing row's judgment, say so explicitly in your final report to the user — don't silently overwrite a past finding.

If no prior document exists, this is a first run — every concern is new.

## 1. Read the source material

- `docs/product_overview.md`, in full — product shape, what's actually public-facing (vs. internal/dev-only), how mature it is, where its data comes from.
- `docs/autoincluded/CODING_STANDARDS.md`, `docs/current/` and the dependency manifests (`pyproject.toml`, `package.json`, `go.mod`) — confirm the real tech stack rather than assuming.
- Every `docs/epic-*/epic-*.md` — **all epics, regardless of status** (Done, Planned, not yet started). A not-yet-built epic's stated scope still tells you about attack surface that's coming, and this document is meant to be ahead of the curve, not reactive to only what's shipped.
- `docs/decisions/`, every `docs/epic-*/decisions.md` and every `docs/epic-*/spec-*.md` — read fully when cross-referencing coverage in §3, not just grepped for keywords. A decision can cover a concern without using the concern's name.

## 2. Derive the concern list (fold one)

For each concern you list, it must be:
- **High-level and stack-shaped, not CVE-shaped.** "This is a Python/FastAPI backend with a Vue frontend, Postgres, Redis, and a multi-tenant org model — here is the category of attack a stack shaped like that has to consider," not a specific package/version finding.
- **Relevant to a publicly-exposed deployment.** Ignore anything that only matters because of a workaround of the current dev or lab setup (an SSH tunnel, a self-signed certificate, insecure cookies for local HTTP): those are known and temporary. If a concern would still matter once the app is genuinely public, it belongs here even if the current setup happens to sidestep it (HTTPS enforcement, CORS correctness and CSRF protection are still real concerns for the eventual public deployment).
- **Not operational hygiene the owner is obviously already responsible for.** Never list "an admin/default password hasn't been changed yet," "don't share your credentials," or any other finding whose entire content is a person needing to do an obvious, already-understood operational step. These aren't architecture/design gaps — they're todo items, not attack-vector categories, and listing them insults the reader's intelligence. If the same area also has a real architectural gap (e.g. a service with no authentication mechanism *at all*, not merely an unchanged default), keep that part and drop only the credential-hygiene framing.
- **Check whether an "external attacker" framing actually applies before using it.** A malicious-PR or external-contributor concern only makes sense for a repo real strangers can actually submit code to. Check the project's own stated repo-visibility model (public vs. permanently private, solo vs. team) before listing anything shaped like "an untrusted contributor could..." — a permanently-private, solo-developer repo has no such pathway, and the concern either doesn't apply or needs to be re-framed around what's actually possible (e.g. dependency-confusion via public package registries still applies regardless of who can open a PR; a malicious-PR-specific framing doesn't).

Organize concerns into categories matching the **actual** tech stack you found in step 1 — don't force a fixed template, and leave out a category the project has nothing of. Examples: Frontend (XSS, CSRF, dependency compromise, secrets exposed to the client), Backend (injection, broken authentication or authorization, SSRF, insecure deserialization, rate limiting, leakage between tenants), Database (access control, encryption at rest, backup exposure), Cache or queue (unauthenticated access, poisoning), File or blob storage (public buckets, signed-URL misuse), Sign-in (session and cookie security, OAuth redirect validation, deprovisioning lag), Monitoring (exposed dashboards, sensitive data in logs), Host and infrastructure (SSH, disk encryption, secrets at rest), and a **General** category for whole-system concerns that belong to no one technology (DDoS, compromise of the deploy pipeline, TLS certificates, backup and restore, incident response).

## 3. Judge coverage (fold two)

For every concern from §2, search the epic decisions/specs from §1 and classify:
- **Covered** — a decision or spec explicitly addresses it. Cite exactly which one (`spec-01-02`, entry `A-12` in `docs/decisions/agent.md`, etc.) in the row's notes.
- **Partially covered** — addressed for part of the concern but with a known gap (e.g. CORS is correctly configurable but has no safe default, or rate limiting exists on one endpoint but not others). State the gap plainly.
- **Uncovered** — no decision or spec touches it at all.

A special case of uncovered, worth its own label rather than blending into the rest: a concern belonging to infrastructure that's **provisioned but not yet used for anything** (a cache stood up ahead of any caching logic, a storage container with nothing wired to it). Don't present these as open gaps needing a fresh decision each run — securing something nothing depends on yet is premature work, not risk reduction. Classify as **Deferred**, with the note stating plainly that it becomes an explicit acceptance criterion of whichever future epic actually builds the feature that uses it, not a vague "revisit later." Once that owner disposition is given once for a piece of unused infrastructure, carry it forward on every rerun without re-asking — it only needs re-litigating if the infrastructure actually starts being used.

## 4. Determine real current risk

Separately from the coverage judgment, assess: is this concern a **live risk right now**, given what's actually built today (not what's planned)? A concern can be "uncovered" but not yet a live risk if the surface it applies to doesn't exist yet (e.g. a public API rate-limiting gap doesn't matter yet if the box isn't publicly reachable at all). Flag anything that's both uncovered/partial **and** already live-exploitable as a **known risk**, distinct from "uncovered but not yet reachable." This distinction is the point of the whole document — don't collapse it for the sake of a shorter report.

## 5. Get the owner's input on anything unresolved

For every concern that is uncovered, partially covered, or newly changed since the last run (§0) — ask the user directly, inline, before finalizing that row. Don't batch this into one giant dump; group by category if there are many, but give the user the chance to respond to each substantively. Their answer becomes that row's **owner note** — it's fine for it to be "will be covered in epic-04," "accepted, won't fix," "actually let's scope this now" (if so, say so in your final report — this skill doesn't implement anything itself), or a correction to your own coverage judgment if you got it wrong. Carry forward unchanged owner notes from §0 without re-asking about them.

## 6. Write `docs/security_concerns.html`

If the project already has an HTML operations document (such as `OPERATIONS.html`), match its visual system — same CSS custom properties, navigation and badge styles — so the two read as one family. Otherwise write one self-contained page with inline CSS, a nav tab per section and three badges (`ok`, `warn`, `bad` for covered, partial, uncovered). Structure:
- A nav tab per category from §2, plus a tab for the **Known Risks** summary from §4 (put this one first in the nav — it's the highest-signal section).
- Each category tab: a table of concerns with columns for the concern itself, coverage badge, and notes (citation + owner note combined, clearly distinguishing "why covered" from "the owner's own comment").
- The Known Risks tab: just the concerns flagged as live risk in §4, in plain language, no re-explanation of the whole methodology.
- A short intro paragraph near the top stating this document's actual scope and limits verbatim close to: high-level attack-vector awareness for a public deployment, not a CVE/dependency scanner, updated by re-running `/security-concerns`.

## 7. Cross-link it

- `docs/product_overview.md`: add one short reference to `security_concerns.html` near the top (a "See also" line, not a new section) — only if it's not already linked from a prior run.
- The HTML operations document, if there is one: add a link to `docs/security_concerns.html` (relative path) in its nav bar or known-gaps section — only if not already linked.

## 8. Report back

Plainly: whether this was a first run or an update, how many concerns are newly added vs. carried forward vs. changed, how many are marked live risk right now, and what you asked the user to weigh in on. Don't re-narrate the document's full contents — the user can open it.
