---
type: standard
updated: 2026-12-12
---
# Design review

Run on a draft spec in a **fresh context**: not the session that wrote it. `/design-review <path>` does this.

```text
Review the draft spec at <path>. Read only this repository and the draft. Change nothing and build nothing.

Answer two questions:
1. What would you need to ask me to build this with no help?
2. How could this be abused, or run twice?

List only what meets the decision rule (docs/shared/agent-rules.md) for the spec's pass; anything already under "Decided by the agent" is decided. Open with the count. Put the questions in one table: number, question in plain words, recommendation, what goes wrong if it is the wrong choice. One short line per cell.
After the table, list in one line each what you would decide yourself.
If nothing meets the rule, say so.
```

The owner's answers go into the spec itself, and a new fresh agent reviews it again, until nothing is open. `/design-review` runs these rounds in one session and lands them in one pull request. An issue is `ready` only when no question that meets the decision rule is open.
