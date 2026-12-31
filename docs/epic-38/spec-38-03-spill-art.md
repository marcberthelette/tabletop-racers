---
type: spec
status: Specified
epic: "38"
updated: 2026-12-31
---
# Spec 38-03: new spill art for Classic

**Status:** Specified — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-38]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no

## Outcome
Honey and milk in the Classic theme look like spilled liquid. The owner picked the looks from the mock-ups:

- **Honey** ([mock-up](mockup-honey.svg)): light and see-through, so the table and road show through; a thin darker rim, bright glints, a smooth rounded edge, a faint shadow, no splash drops.
- **Milk** ([mock-up](mockup-milk.svg)): white, with a narrow see-through edge, one soft sheen, a few small drops around it, no shadow.

The mock-ups fix the look, not the outline: each file follows its own type's circles.

## Out of scope
The other 10 themes, juice (removed by [[spec-38-05-no-juice]]), crumbs, cereal, the cup, and how much or where a spill slows or slides a car.

## Contract
Stands alone. Provides the six files `spill-{honey,milk}-{s,m,l}.svg` in `src/assets/worlds/breakfast/`: plain shapes (no gradients or filters), at most 20 KB each, 256 pixels a tile, view box the box of the type's circles grown by 0.25 tile on each side. The first shape is the liquid's outline, a path of straight segments (`M… L… Z`), within 0.15 tile of the union of the type's circles. The other themes' files are unchanged.

## Business rules
- The area that acts on a car is the type's circles, as today.
- Every theme's outline still matches its circles: the Classic two kinds by the rule above, all other spill files by today's (0.02). The tests that compare a theme's spill outline and frame with Classic's leave these two kinds out.
- The budgets of `scripts/budget.mjs` hold.

## Decided by the agent
- Stray drops and shadows are decoration: they do nothing to a car.
- Each size is its own shape, not one scaled.
- The first shape is an unpainted (`fill="none"`) copy of the outline, so a shadow can be painted under the liquid.
- The builder's palette icon and spot picture (`spotSvg`, `src/render/tiles.js`) widen their crop by the same 0.25 tile for honey and milk, the one code change here.
- A drop may be clipped at the edge of a track picture.
- The drawings are made by hand or by a throwaway script; the files are what is kept.

## Acceptance scenarios
- **Files.** Given the six files, when checked, then each meets the contract.
- **Picture.** Given a track with both spills, when raced, built or shown as a picture in Classic, then each shows the new art in place.
- **Other themes.** Given another theme, when a spill is shown, then it looks as today.
- **Owner's check.** Given the pull request, then it shows a screenshot of the six in the game beside the chosen mock-up.

## Definition of done
- [ ] Each scenario passes as a test, written first (the last is a screenshot)
- [ ] `docs/current/look.md` updated
- [ ] `make check` passes
