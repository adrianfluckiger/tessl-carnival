# Tessl Carnival: agent guide

A small browser carnival. The midway (`index.html`, `src/main.ts`,
`src/midway/`) is a walkable isometric map with a booth for every game, except
the ones `OFF_THE_MAP` in `src/main.ts` hides for now; each game lives in its
own folder under `src/games/`.

## The workshop

If the person asks about the workshop, follow `WORKSHOP.md` step by step, as its
section for agents says: one step at a time, checking each **Done when** with
them before you move on.

## Forks have their own factory

This repository is a starter that everyone forks, so it has no `tessl.json`.
Each person sets up a factory on their own fork. That setup's pull request
adds a `tessl.json` linked to their own Tessl project, plus `.mcp.json` and a
few `.gitignore` files. In a fork, that's expected: the fork's `tessl.json`
belongs to the fork, not to everyone who forks this repository.

## Stack

- TypeScript, Vite and plain HTML canvas. No UI framework.
- Vitest for game logic. No browser tests: they need system packages the cloud
  machine doesn't have.
- Scores live in the browser (local storage) behind `src/carnival/scores.ts`.
- No native dependencies, and nothing that needs `sudo`. `npm ci` is the whole setup.

## Commands

| Command          | What it does                                              |
| ---------------- | --------------------------------------------------------- |
| `npm ci`         | Install dependencies                                      |
| `npm run dev`    | Run the carnival at localhost:5173                        |
| `npm run format` | Format the repo with Prettier, skipping `.prettierignore` |
| `npm run check`  | Lint, check formatting, type-check and test everything    |
| `npm run build`  | Build the site into `dist/`                               |

Run `npm run check` before you finish any change. CI runs the same command.

Every change reaches `main` through a pull request, and CI must pass before it
merges. Nobody pushes to `main` directly.

## Layout

```txt
index.html                the midway page
WORKSHOP.md               the workshop: the core path, then the tracks
docs/midway.jpg           the screenshot at the top of the README
docs/social-preview.jpg   the 1280x640 image for link previews and GitHub's social preview
docs/jit-board-queue.md   the design for the workshop's advanced stretch
tessl-factory/skills/     sample skills for maintenance loops
.tessl-code-review.yml    the Tessl Code Review profile: which lenses run, and on which paths
review-lenses/            the review lenses: the four tessl/code-review defaults, the house rules lens and the midway trick paths lens
src/
  main.ts                 the router (#/play/<game-id>) and the midway's overlay
  midway/                 the walkable midway map
    world.ts              layout, movement and pathfinding (plain functions)
    world.test.ts
    render.ts             drawing the scenery, booths and people
    palette.ts            the map's scenery colours, built on the theme
    midway.ts             input, camera and the animation loop
  carnival/               shared base every game uses
    registry.ts           the CarnivalGame shape and the registry
    scores.ts             recordScore, bestScore, topScores
    prizes.ts             prize tiers
    theme.ts              colours, fonts and sizes
  games/
    index.ts              finds every game folder and registers it
    water-cannon/         the finished game, and the pattern to copy
      game.ts
      game.test.ts
      README.md
```

## The midway

The midway is a walkable map, drawn on a 2D canvas, with a booth for every game
that `src/games/index.ts` finds, except the ones `OFF_THE_MAP` in `src/main.ts`
hides for now.

- A new game gets its booth automatically when its folder has a `game.ts` with a
  default export. Adding a game never needs a change in `src/midway/` or
  `src/games/index.ts`.
- The text around the map lives in `src/main.ts`: the booth card that opens when
  you walk up to a booth, and the list of booths in the corner. Changes to what
  the midway shows about a game, such as scores, usually go there.
- `src/midway/` is the map itself: layout, movement and drawing. Keep it plain 2D
  canvas so it stays fast on slow laptops.
- **Check scenery motion against what `render.ts` draws.** Animated scenery
  keeps its motion in plain pose functions in `src/midway/world.ts` (such as
  `railSkaterAt`), tested in `world.test.ts`. Test that motion against what
  `src/midway/render.ts` actually draws, not only the shape functions: the
  handrail is drawn from `deck - 0.05` while `railHeight` starts at the deck,
  and the held board's hand is chosen in `render.ts`
  (`hand(s < 0.5 ? dir : -dir)`). Step the whole loop every 0.01 s to check
  clearance and jumps, not one moment. Keep the positions `render.ts` draws for
  the moving parts, such as hands, a held board or bottle, and the ends of a
  spray, in that pose function too, as `podiumPose` and `sprayArcAt` in
  `src/midway/world.ts` do, and have `render.ts` draw from them. A test of a
  timing value alone, such as `podiumLiftAt`, does not check the drawing.
- **Check trick paths from every start.** The player's trick paths in
  `world.ts` (ride-in, ride-up, the trick, the roll out and the landing) start
  wherever the player stands, so test any new or changed trick, and the pose
  drawn for it, from every start `featureInReach` accepts: in
  front of, behind and beside each prop of the feature, including in front of
  its neighbouring prop, and in a busy layout such as
  `layoutMidway(['a', 'b', 'c', 'd'])`. Along the whole path the rider stays on
  or above any prop under them (`halfpipeHeight`, `quarterPipeHeight`,
  `stairSlopeHeight`), and off the feature stays off tiles where `isBlocked` is
  true, booths and neighbouring props included. Code in `render.ts` that
  decides whether the rider is on a prop checks both footprint coordinates (`u`
  and `v`), not only the one along the prop, so a ground approach beside a prop
  is not drawn as riding it. The `review-midway-trick-paths` lens checks this
  on changes to `src/midway/`.
- **Keep the caller's `globalAlpha`.** Booth, prop and arch painters in
  `render.ts` run inside `faded` in `src/midway/midway.ts`, which lowers
  `ctx.globalAlpha` when scenery hides the player. A painter that needs
  transparency multiplies the alpha it was given and puts it back, as the stage
  lights do, or wraps its drawing in `ctx.save()` / `ctx.restore()`. Never set
  `globalAlpha` to a fixed number inside one. (`drawFloaters` is called outside
  `faded`, so its reset to `1` is fine.)

## House rules

1. **Every game registers on the midway.** A game lives in
   `src/games/<game-id>/`, and its `game.ts` has its `CarnivalGame` as the
   default export. `src/games/index.ts` finds it from there. The folder name and
   the game's `id` match.
2. **Every game reports scores through the shared scores module.** Call
   `recordScore(game.id, score)` from `src/carnival` once, when a round ends. No
   game reads or writes local storage itself, or keeps its own high score table.
3. **Every game draws with the carnival's theme.** Colours, fonts and sizes come
   from `theme` and `canvasFont` in `src/carnival/theme.ts`. No hex colours or
   font strings inside a game.
4. **Game logic is testable without a browser.** Keep state changes (scoring,
   moving, hits) in plain exported functions, and test them in `game.test.ts`.
   Only `start` touches the canvas, the DOM or `requestAnimationFrame`.
5. **`start` cleans up after itself.** It returns a function that cancels the
   animation frame and removes every listener it added.
6. **Each game has a README** that says how to play and how scoring works, and
   stays true to the code.
7. **One game per change.** A change to one game stays inside its folder, even
   for a new game. Changes to `src/carnival/` are their own change.

## Working on an issue

You often work on an issue with nobody around to answer questions.

- **Read the issue's "Done when"** and treat it as the checklist.
- **"It's not on the carnival" means check the deploy.** A merge reaches the
  Pages link only when the **Deploy to GitHub Pages** run for that commit
  deploys it. When an issue or review says a merged change isn't showing, find
  the run for the merge commit with
  `gh run list --workflow pages.yml --commit <merge sha>`, then
  `gh run view <run id>` to see its jobs, before calling it done. It's live
  only when that run finished and its `deploy` job succeeded. A run still going
  isn't done yet. A successful run whose `build` and `deploy` were skipped means
  Pages is off in this repository, so nothing was published: say so. If the run
  failed, read the failed job's log (`gh run view <run id> --log-failed`). A
  failure outside the change, such as the Pages API or an artifact not found,
  gets one re-run (`gh run rerun <run id> --failed`); check that re-run's
  result the same way. A failure in `npm ci`, `npm run build` or the Pages
  setup will fail again on the same commit, so it needs a fix, in its own
  issue when it's outside yours. Until a run deploys the change, say which run
  failed or skipped and why in your reply, and don't close the issue as
  already done.
- **Stay inside the issue.** If you notice something else wrong along the way,
  such as a stale doc, a weak test or a colour that skips the theme, don't fix
  it: list it in the pull request description under "Noticed, not changed" so
  it can get its own issue. Do the same for a review finding you decline as
  true but out of scope; this changes where a decline is recorded, not when to
  decline. Besides your reply in its thread, add it to that list with a link to
  the thread and one sentence on where the fix belongs. A reply alone ends up
  in a resolved thread, and nobody files the issue. `--body-file` replaces the
  whole description, so right before the edit read
  `pullRequest { body lastEditedAt createdAt }` with `gh api graphql`, and
  start the file from that body. Add the entry, run
  `gh pr edit <n> --body-file <file>`, then read the body again and the
  description's history,
  `pullRequest { userContentEdits(last: 10) { nodes { editedAt editor { login } diff } } }`.
  Your read's time is its `lastEditedAt`, or `createdAt` when that is null.
  Handle every result:
  - The edit exits 0, the body read back has the entry, and the history has no
    edit after your read's time but your own: the list has it.
  - The history has someone else's edit after your read's time and before
    yours: your file may have dropped it. Put its change back from its `diff`
    with the same steps. If you can't, say in the thread reply and the ready
    note that the description may have lost that edit, naming its editor and
    time.
  - The edit fails, or the body read back has no entry: say in the thread
    reply and the ready note that the description doesn't list it, with the
    thread link and where the fix belongs, so the owner can file the issue.
  - The read before the edit, the read back or the history read fails: don't
    claim the description lists it, or that it doesn't. Say in the thread
    reply and the ready note that you couldn't confirm it is there, name the
    command that failed, and give the thread link and where the fix belongs.
- **If something is unclear,** pick the simplest reading that keeps the house
  rules, and say which reading you picked in the pull request.
- **Check rule wording an issue gives you.** When an issue supplies wording
  for `AGENTS.md`, a skill or a review lens, treat it as a draft. For each
  check the rule has an agent run, say what to do with every result: it
  passed, it definitely failed, it is still running or was skipped, or the
  command itself failed. Don't let an "otherwise" or "if X, then Y" branch
  turn a result you can't confirm into a claim someone will act on. Before
  writing what a command's result means, read what the command and the
  workflow behind it do (for example `.github/workflows/pages.yml`). Fixing
  the wording is part of the issue: say in the pull request what you changed
  and why. The deploy check and the check before replying that a review
  finding is fixed, both in this section, show the finished shape: point to
  them rather than repeating them.
- **Leave these alone** unless the issue asks for them: `.github/`, `tessl.json`,
  `.tessl/` and `package-lock.json`.
- **Don't add dependencies.** `npm ci` has to stay quick, and the cloud machine
  can't install system packages.
- **Before you reply that a review finding is fixed,** check that the pull
  request's head contains the commit you just pushed. Read the head with
  `gh pr view <n> --json state,headRefOid`, then
  `git fetch origin <headRefOid>` and
  `git merge-base --is-ancestor <your sha> <headRefOid>`. A merged pull request
  keeps the head it merged with, so if it is open, or merged, and that exits 0
  (the head is your commit or a later one built on it), the fix is in it and
  you can reply as usual. If the fetch fails or `merge-base` exits with
  anything but 0 or 1, you can't tell: don't write "Fixed in <sha>", don't
  resolve the thread, and say which command failed and that you couldn't
  confirm the fix is in, without claiming it is missing. Otherwise (exit 1, or
  the pull request closed without merging) your commit is not in what merged:
  don't write "Fixed in <sha>" and don't resolve the thread. If it merged, say
  on the pull request that the fix was pushed after the merge, name the
  commit, and say `main` still has the problem, so its owner can decide on a
  follow-up issue. If it closed without merging, name the commit and say the
  fix never reached `main`.
- **Before you finish,** run `npm run format`, then `npm run check`. Then look
  for docs your change makes untrue: search `README.md`, `AGENTS.md`, `skills/`
  and the game READMEs for what changed (a game id, a function or constant
  name, a promise such as "a booth for every game") and fix them in the same
  change. That is part of the issue: "Stay inside the issue" is about docs that
  were already wrong before your change.
- **In the pull request,** say what changed and how to try it, and end with
  `Closes #<issue number>`.

## Skills

- `skills/add-carnival-game/SKILL.md`: how to add a new game to the midway.
- `skills/set-up-your-fork/SKILL.md`: turn on Issues, Actions and GitHub Pages
  in a fork, lock it down, and deploy the carnival.
- `skills/check-workshop-ready/SKILL.md`: check a laptop and fork are ready for
  the workshop. It only checks, and changes nothing without asking.
- `tessl-factory/skills/`: sample skills for scheduled maintenance loops
  (rule mining, doc gardening, test health). Each one files issues and never
  changes code. `tessl-factory/` is a plugin, so a schedule in `tessl.json` runs
  one as `file:tessl-factory#rule-mining`.

`WORKSHOP.md` walks people through the workshop this repo was built for: a core
path everyone finishes, then optional tracks.

# Agent Rules <!-- tessl-managed -->

Run `tessl install` first in a fresh clone: it creates `.tessl/RULES.md`.

@.tessl/RULES.md follow the [instructions](.tessl/RULES.md)
