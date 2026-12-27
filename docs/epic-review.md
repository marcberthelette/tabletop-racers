---
type: standard
updated: 2026-12-26
---
# Epic review

Run by `/review-epic NN` in a **fresh context**, on Opus, after each spec passed the [[design-review]] and before the specs are built.

```text
Review epic <NN> as a whole: docs/epic-<NN>/epic-<NN>.md and every spec it links. Read only this repository. Change nothing and build nothing.

Each spec was already reviewed alone. Do not review them again for corner cases or details inside one spec. Report only these four:
1. Gap: something the epic's goal needs that no spec builds.
2. Overlap: two specs build the same thing.
3. Mismatch: two specs assume different things, or their `## Contract` sections do not match along the chain.
4. Order: a spec comes in the build order before something it needs.

Open with the count. Put the findings in one table: number, kind, specs, the problem in plain words, recommended fix, what goes wrong if it is left. One short line per cell. A spec already Built or Complete cannot change: recommend a new spec.
If there is nothing, say so.
```
