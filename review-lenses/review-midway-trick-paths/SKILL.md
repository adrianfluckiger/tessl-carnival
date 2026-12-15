---
name: review-midway-trick-paths
description: Review a change to the midway's skate tricks for whether each trick path, and the pose drawn for it, holds from every start the player can reach, as the "Check trick paths from every start" rule in AGENTS.md asks. Use as one lens in a code review run.
---

# Review lens: Midway Trick Paths

Review changes under `src/midway/` for whether the player's tricks hold up from wherever the player can start them, not only from the start the tests happened to use.

## Scope

- **Starts** Which starts a trick can begin from: every standable point `featureInReach` in `src/midway/world.ts` accepts for its feature, in front of, behind and beside each of its props, including in front of a neighbouring prop of the same feature, and in a busy layout such as `layoutMidway(['a', 'b', 'c', 'd'])`.
- **Paths** Whether the whole path, from the ride-in and ride-up through the trick to the roll out and the landing from `landingSpot`, stays on or above any prop under the rider (`halfpipeHeight`, `quarterPipeHeight`, `stairSlopeHeight`), and off the feature stays off tiles where `isBlocked` is true, booths and neighbouring props such as a quarter pipe or a bank included.
- **Drawing** Whether `src/midway/render.ts` draws the pose the path describes: code that decides whether the rider is on a prop, such as `onPipe`, checks both footprint coordinates (`u` and `v`), so a ground approach beside a prop is not drawn as riding it.

## Method

Read "Check trick paths from every start" and "Check scenery motion against what `render.ts` draws" in the midway section of `AGENTS.md`.

For each trick the change can affect, list the starts `featureInReach` accepts for its feature: a trick it adds or changes in `src/midway/world.ts`, a trick whose pose it changes the drawing of in `src/midway/render.ts`, and every trick on a feature whose reach or layout it changes (`featureInReach`, `layoutMidway`, a prop's footprint or height). Then follow `startTrick`, `playerTrickAt` and `trickPosition` from each of them. Step the whole trick, every 0.01 s, rather than checking one moment. At each step, compare the rider's height with the surface under them, and the tile under them with `isBlocked`.

Then read how `drawPlayerTrick` and the rider painters in `src/midway/render.ts` draw that pose: which prop they treat the rider as on, and from which height. The handrail is drawn from `deck - 0.05` while `railHeight` starts at the deck.

Check the tests in `src/midway/world.test.ts` against the same list: a trick on it is covered when its test loops over starts on every side of each prop, beside the prop included, and in a busy layout, and the tests exercise the renderer's own check, imported from `render.ts`, not a copy of it in the test.

## Threshold

Report a trick path, from a start the player can reach, that passes through a booth or a neighbouring prop, dips below the surface under the rider, or lands on a blocked tile; a renderer check that treats a ground approach as riding a prop; and a trick on the Method's list whose tests leave out a start on one side of a prop, the start beside it, or a busy layout.

Do not report:

- Code outside `src/midway/`.
- Starts `featureInReach` rejects, or points the player cannot stand on.
- Scenery motion that is not the player's trick, such as the skaters who ride on their own, unless the change moves what they ride.
- Anything lint, the type-checker or the tests already enforce.

## Reporting

- Name the trick, the feature and the start, as a point such as `(1.5, 5.5)`, and the layout it was found in.
- For a path or drawing finding, name the moment, or the part of the trick, where it goes wrong, and what is there: the booth or prop it passes through, or the surface height and the rider's height.
- For a path or drawing finding, state the consequence the player sees, not a worse one: a rider drawn through a booth or under a ramp, or drawn on a prop while beside it.
- For a coverage finding, where the trick holds but its tests leave a start out, name the test, the accepted start or layout it leaves out, and say the trick was checked from it and holds. Do not claim a failure you did not find.
- State the fix, and the start the test should add so the case stays covered.
