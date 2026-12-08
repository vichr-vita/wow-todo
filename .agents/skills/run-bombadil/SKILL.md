---
name: run-bombadil
description: Run Bombadil, the property-based web UI explorer, against Wow ToDo through `mage test:bombadil`, triage its violations, and add properties to its spec. Use when asked to run Bombadil, explore the UI for bugs, look at a Bombadil trace, or write a Bombadil property.
---

# Running Bombadil

Bombadil (pinned to 0.8.1 in `frontend/package.json`) clicks, types and navigates through the app at random and checks properties after every action. It finds unhandled errors and wrong UI state on action sequences nobody scripted. It does not replace Playwright: violations are leads to confirm with a Playwright test, not failing tests to rerun.

Always run it through mage. It builds the API, starts it with an in-memory SQLite database, seeds it, serves `dist-dev` with `vite preview` proxying `/api` (so the SPA and the API share one origin), and runs Bombadil headless. Runs are local and on demand. Never point Bombadil at a deployed host.

```bash
mage test:bombadil "" 2>&1 | tee /tmp/bombadil.log                  # one 5-minute round
mage test:bombadil "--time-limit 20m" 2>&1 | tee /tmp/bombadil.log
VIKUNJA_BOMBADIL_ROUNDS=3 mage test:bombadil "--time-limit 20m" 2>&1 | tee /tmp/bombadil.log
mage test:bombadil "--exit-on-violation" 2>&1 | tee /tmp/bombadil.log
```

Save the output once and read the file. A round takes as long as its time limit.

- Arguments go to `bombadil browser test`; paths are relative to `frontend/`. `--headless` and, without `--time-limit` or `--reproduce`, `--time-limit 5m` are added for you. Do not pass `--output-path`.
- `VIKUNJA_BOMBADIL_ROUNDS=N` runs N rounds back to back. Each round restarts the API and reseeds it, so a long run does not wear out the seeded world. The preview server and the build are shared.
- `VIKUNJA_E2E_SKIP_BUILD=true` skips rebuilding the API binary. The other `VIKUNJA_E2E_*` overrides of `test:e2e` apply too, except `VIKUNJA_E2E_WORKERS`.
- The browser is the Chromium installed for the repository's Playwright version (`pnpm exec playwright install chromium` in `frontend/` if missing). Set `CHROME` to use another binary.

## Results

Each run gets a directory `frontend/bombadil-traces/<YYYYMMDD-HHMMSS>/` (gitignored, on disk rather than in `/tmp` because traces are large: a 5-minute round wrote 42 MB). Round N writes `round-N.bin` (the trace) and `round-N.log` (its Bombadil output). A round that exits 0 has both deleted unless `VIKUNJA_BOMBADIL_KEEP_TRACES=true`; an empty run directory is removed.

The run ends with one line per round:

```
--- Bombadil summary ---
round 1: exit 0, no violations
round 2: exit 2, violated noUnhandledPromiseRejections, trace frontend/bombadil-traces/20261207-210000/round-2.bin
```

Exit code 2 is a property violation, 1 is any other Bombadil error (for example a spec that fails to load). `mage` fails if any round did not exit 0. Delete old run directories yourself when you are done with them.

Known noise:

- Four product bugs trip a round until they are fixed. Each was reproduced with a Playwright script outside Bombadil:
  - `noUnhandledPromiseRejections` with `Error: NO_PROJECT`: "New quest" in quick actions, outside a zone, for a user without a default zone. Nothing is saved and no message appears.
  - `noUnhandledPromiseRejections` with `ApiError: Not Modified`: `[Undo]` on a "Quest completed" toast after the quest was already reopened elsewhere, for example by another client. The undo patch changes nothing, the API answers 304, and the update mutation rejects the empty response.
  - `overviewSurvivesReload` with quests out of order: a due date changed through an Overview row's date popup puts the quest's new day group at the top of the list until a reload.
  - `questLogSurvivesReload` with a new quest missing before the reload: completing or reopening a quest while the list refetches after an accept cancels that refetch, so the new quest appears only after a reload.
- `frontend/public/wow/` textures are gitignored, so images are broken in a clean checkout. No property checks images.
- `WARN ... quiescence timer ... sending Quiesced anyway` and `failed to instrument requested script` lines are harmless.

## Triage

In this order:

1. Read the round's log. Each violation prints the property, the failing value and the time, and the action list above it shows the path that led there.
2. Query the trace as JSON, one object per state with the action, URL, violations and every extractor value:

   ```bash
   cd frontend
   pnpm exec bombadil trace bombadil-traces/<run>/round-1.bin --json > /tmp/trace.jsonl
   pnpm exec bombadil trace bombadil-traces/<run>/round-1.bin --state 160..170 --screenshots /tmp/shots
   ```

3. Optionally browse it: `pnpm exec bombadil browser inspect --no-open --port 1073 bombadil-traces/<run>/round-1.bin`. It binds to `0.0.0.0`, so anyone who can reach the port sees the screenshots. Stop it when done.
4. Write the reproduction as a Playwright test under `frontend/tests/e2e/` and confirm it fails. That test, not the trace, goes into the fix PR.

Decide whether the violation is a product bug or a fault in the spec before fixing anything. In the spike, four of five non-mutant violations were spec faults.

`mage test:bombadil "--reproduce bombadil-traces/<run>/round-1.bin"` replays a trace against a freshly seeded API (one round only, trace written to `reproduction.bin`). Expect it to diverge: it did within 35 actions in 4 of 4 spike attempts, because layout and timers vary. Pin `VIKUNJA_E2E_FRONTEND_PORT` to try the same origin. `bombadil shrink` has no hook to reseed the API between replays, so it is of little use here.

## The spec

`frontend/tests/bombadil/`:

| File | Holds |
|---|---|
| `spec.ts` | The base spec: re-exports the modules below. Header lists the language traps. |
| `session.ts` | Login custom action, `authentication` (the only actions while signed out), `signedIn` guard. |
| `health.ts` | Default properties, the console error ignore list, `noApiServerErrors`, `noStuckLoading`. |
| `exploration.ts` | Click filters for off-limits areas, safe Back, weights. |
| `models.ts` | What the quest log, the quest board and the Overview show, read from the DOM. Shared selectors. |
| `checkpoint.ts` | The forced action sequences properties compare across: settle, reload, visit, watch. |
| `questActions.ts` | Actions random input almost never produces: board drag (with a share for the completing stage), quest log drag, add quest, complete the selected quest. A custom action clicks through `tap`, so it never acts through a popup or a loading view. |
| `properties/` | App properties, one module per concern. Every `.ts` file here is loaded. |
| `seed.setup.ts`, `seed.config.ts` | The seed, run through Playwright and the e2e factories before each round. User `bombadil`, password `1234`. |

`mage test:bombadil` generates `run.generated.ts` (gitignored), which re-exports `spec.ts` and every `properties/*.ts`, typechecks it, and hands it to Bombadil.

### Properties

Each one was seen failing against the mutant in its row and passing with the mutant reverted.

| Property | File | Holds when | Mutant that breaks it |
|---|---|---|---|
| `questLogSurvivesReload` | `properties/reload.ts` | A settled quest log shows the same quests, in the same order and done state, after a reload. A quest completed in place may be gone, because the view may filter completed quests out and keeps them on screen only until it loads again. | `updateTaskPositionMutationOptions` or `updateTaskMutationOptions` returns its input without calling the API. |
| `questBoardSurvivesReload` | `properties/reload.ts` | A settled board shows the same cards in the same stages and order after a reload. | `moveTaskMutationOptions` returns without calling `taskBucketUpdate`. |
| `overviewSurvivesReload` | `properties/reload.ts` | A settled Overview shows the same quests, each under the same zone, in the same order after a reload. A quest completed in place may be gone, as in the quest log. | `useDelayedLoading` never clears its flag, so the reloaded Overview never draws. See the gap below. |
| `viewsAgreeOnOpenQuests` | `properties/views.ts` | Going from one of quest log, board and Overview to another shows the same open quests of the zone. | `pkg/models/tasks.go` drops the new task's `taskBuckets`, so a new quest is missing from the board. |
| `questCountMatchesList` | `properties/views.ts` | "Quests: N" in the quest log equals the open quests listed. | `openQuestCount` in `ProjectList.vue` counts completed quests too. |
| `doneStageCompletesQuests` | `properties/board.ts` | A card dragged into the completing stage is done, and one dragged out is open. | `pkg/models/kanban_task_bucket.go` no longer sets `task.Done = true`. |
| `parchmentShowsSelectedQuest` | `properties/questLog.ts` | The quest log highlights exactly one quest, and the parchment shows that quest. | `ProjectList.vue` passes `selectedTaskId` instead of `selectedTask?.id` as the highlighted row. |
| `toastsDisappear` | `properties/toasts.ts` | No toast stays longer than 15 seconds unless the pointer or focus holds it. | `startActionTimer` in `Notification.vue` never starts the timer. |
| `noStuckLoading` | `health.ts` | A spinner in the main content is gone within 15 seconds. | `useDelayedLoading` never clears its flag. |
| `noApiServerErrors` | `health.ts` | No `/api/` response has status 500 or above. | `Task.Update` in `pkg/models/tasks.go` returns a plain error. |

A mutant the explorer cannot reach proves nothing, and the Overview has a gap. No mutant that makes it show stale data has been killed in ten minutes:

- `updateTasks` in `ShowTasks.vue` no longer refetching: only a quest line's check or star calls it, and the touch variant has no checks (see "What the explorer sees").
- `invalidateTaskMembership` no longer marking the task lists stale: a stale Overview needs a change elsewhere and a return to the Overview without a page load in between, and the checkpoints reload so often that three runs had none.

What `overviewSurvivesReload` checks in practice is that the Overview draws again after a reload and that changes made on the Overview itself are stored. The second found the day-group order bug under "Known noise".

### Adding a property

Add one file, `frontend/tests/bombadil/properties/<concern>.ts`. Mage loads it without further wiring.

1. Write the invariant as one sentence a user would agree with, and take both sides of the comparison from the running app: the same view later, another view, the server after a reload. An expected value computed the way the code under test computes it proves nothing.
2. Pick the shape. A fact about one settled state: `always(() => !settled() || ...)`. A before and after: capture the model at `settled()`, then compare inside `next(...)` after `reloadAwaited()`, `visited()` or `dragged()` (see `properties/reload.ts`). A time limit: measure in the page, as `properties/toasts.ts` does, because `watch` only keeps the page still.
3. Read the DOM through `models.ts` and return `true` whenever the view may show only part of the truth: filtered, paged, collapsed, loading. Done when every guard names the reason in a comment.
4. Kill it with a mutant. Plant a small bug in the app code the property guards (the property itself stays untouched), run until the log prints `<property> was violated`, read the before and after states in the trace to confirm the bug you planted is what it saw, and revert. Go mutants need the API rebuilt, and so does the first run after one is reverted, or that run still tests the mutant. Only for a frontend mutant after a clean API build add `VIKUNJA_E2E_SKIP_BUILD=true`. Done when `git status --short pkg frontend/src` is empty again and the mutant is recorded in the table above.
5. If the mutant survives five minutes, count how often the run reached the property's checkpoint (actions per kind in the trace JSON). Usually the explorer never got there: add an action to `questActions.ts` or raise a weight, as was done for drags into the completing stage and for watches. A property with no mutant that kills it is deleted. A change to `checkpoint.ts`, `exploration.ts` or `questActions.ts` can starve another property, so rerun every mutant after one.
6. Run ten clean minutes. A violation is a product bug to confirm with Playwright and report, or a missing guard from step 3.

Rules of the files:

- Export properties and, if a property needs its own moves, action generators guarded with `.when(signedIn)` from `../session.ts`.
- Relative imports need the `.ts` extension, or Bombadil fails to resolve them.
- Exported names must be unique across all modules. `export *` drops a clashing name silently; the typecheck mage runs first catches the clash as TS2308.
- Typecheck and lint: `cd frontend && pnpm exec tsc -p tests/bombadil/tsconfig.json && pnpm exec eslint tests/bombadil`.

### What the explorer sees

Bombadil's headless Chromium reports no hover and no fine pointer, so the app runs its touch variant: the board uses SortableJS's fallback drag and cards move by their `.handle`, and quest lines have no check (the button under the parchment completes the selected quest). The desktop variant, with native drag and drop and the checks, is not explored. Bombadil's `MouseDrag` starts no native drag, which is why the quest log drag is a custom action that sends the drag events itself.

### Spec language traps

- `guard.implies(now(...))` evaluates the consequent even when the guard is false. A consequent that dereferences something that can be null makes the spec fail to load (`TypeError: cannot convert 'null' or 'undefined' to object`). Write one thunk with the guard inside it and return `true` early.
- A state with no available action ends the round with `Error: no actions available` and exit code 1. Keep the low-weight `Wait` in `exploration.ts`.
- Extractors and custom action handlers run inside the page, with the whole spec bundle loaded there: they can call module-scope functions and read module constants. State they keep between calls lives on `window` and dies with a reload.
- Weights are integers from 0 to 65535.
- Bombadil moves on about 5 seconds after starting a custom action, finished or not. Split a longer wait into steps, as `watch` in `checkpoint.ts` does.
- Bombadil does not print a property's `console.log`. Read extractor values from `bombadil trace --json`.
