# Context: the `security-concerns` skill

Not a spec in any project's epic system — this skill is standalone and portable across repos. This file exists so a future update to `SKILL.md` (in this repo, in a template repo, or wherever it ends up living) starts from the same understanding it was designed with, rather than re-deriving intent from the instructions file alone.

## Origin

Built 2026-09-05 during canopy-platform work, in a conversation that also touched threat-vector categories in general (account hijacking vs. XSS vs. CSRF vs. supply chain) and the difference between this skill and the built-in `/security-review` skill. Not canopy-platform-specific by design — the owner's stated intent from the start was "I will not save the spec for this in canopy-platform, it'll move to my template repo and live in my home."

## Goal

A standing, project-level document — not a one-off report — that answers one question: **for a stack shaped like this, what are the known categories of attack a public-facing deployment has to reckon with, and has this project actually thought about each one.** Run it before closing an epic (or the equivalent milestone in a non-epic-based project) as a check against introducing a new class of attack surface without noticing.

## Explicitly not this skill's job

- **Not a CVE/dependency scanner.** No package-version-specific findings. The framing is "you're a Python+FastAPI+Vue+Postgres+Redis app, here's what a stack shaped like that needs to consider" — categories, not instances.
- **Not a code-diff reviewer.** That's the built-in `/security-review` skill (reviews the pending git diff for injected vulnerabilities). This skill reads the whole platform's documented decisions, not a diff, and produces a persistent artifact rather than a point-in-time review.
- **Not a guarantee of safety.** The owner's own framing: "not a report that will tell me this app is 100% safe... I want somewhat a proof that known attack vectors are known and were considered when designing/coding the app." It's an awareness/accountability document, not a certification.

## Design decisions, and why

- **Categories are derived from the actual stack each run, not a fixed template.** A project's real tech choices (which datastore, which frontend framework, whether there's a queue, etc.) should drive the category list, so the skill stays useful if ported to a project with a different stack.
- **Reads *every* epic/milestone doc regardless of status (done, planned, not started).** A not-yet-built feature's stated scope still previews attack surface that's coming — the point is to be ahead of the curve, not just audit what already shipped.
- **Coverage has three states (covered / partial / uncovered), and separately, a live-risk flag.** "Uncovered" alone conflates two very different situations: a real gap in something already exposed, versus a gap in something that isn't reachable yet because the surface it applies to doesn't exist in production yet. Collapsing those two into one bucket was explicitly rejected — the live-risk distinction is the actual point of the document, not a nice-to-have.
- **Ignores dev/local-only workarounds, but not the underlying concern.** E.g. a project might run HTTP-only in dev/lab for convenience — that specific instance doesn't belong in this doc, but "does this app enforce HTTPS/CSRF/CORS correctly once public" still does, since that's the real, permanent concern the workaround is temporarily sidestepping.
- **Rerun-safe by design.** The skill reads its own prior output first and treats it as the starting point, carrying forward past coverage judgments and the owner's own annotations (e.g. "accepted, won't fix," "deferred to epic-04") unless something genuinely changed. It should never feel like starting over on every run — that would make it too expensive to run habitually before every milestone close, which defeats the purpose.
- **Interactive, not fire-and-forget.** For anything uncovered/partial/newly-changed, the skill asks the owner directly during the run rather than just producing a draft with TODOs. The owner's disposition on an unresolved item is itself part of the record — "I know about this and I'm choosing not to fix it yet" is a valid, trackable outcome, not a failure state.
- **Output matches the project's existing ops-manual visual style** (in canopy-platform: `OPERATIONS.html`'s CSS/token system, nav-tab structure, badge conventions) so the two documents read as one family rather than a bolted-on report with different visual language. Reused conventions when reusable, e.g. `badge ok`/`warn`/`bad` for the same covered/partial/uncovered meaning `OPERATIONS.html` already uses.

## Naming

Slash command: `/security-concerns`. Output filename convention: `security_concerns.html`, placed next to whatever the project's own product-overview doc lives next to (in canopy-platform: `docs/canopy_overview.md`) — matching that doc's own naming convention (snake_case here) rather than forcing a fixed name across projects.
