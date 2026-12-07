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

- Until the toast Undo fix lands, clicking `[Undo]` twice raises `noUnhandledPromiseRejections` with `Uncaught (in promise) ApiError: Not Modified`. It is a real bug, already tracked.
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
| `properties/` | App properties, one module per concern. Every `.ts` file here is loaded. |
| `seed.setup.ts`, `seed.config.ts` | The seed, run through Playwright and the e2e factories before each round. User `bombadil`, password `1234`. |

`mage test:bombadil` generates `run.generated.ts` (gitignored), which re-exports `spec.ts` and every `properties/*.ts`, typechecks it, and hands it to Bombadil.

### Adding a property

Add one file, `frontend/tests/bombadil/properties/<concern>.ts`. Nothing else needs to change.

```ts
// The Overview's quest count equals the open quests it lists.
import {always} from '@antithesishq/bombadil'
import {extract} from '@antithesishq/bombadil/browser'

const overview = extract(state => ...)

export const overviewCountMatchesList = always(() => ...)
```

- Export properties (`always`, `eventually`, ...) and, if the property needs its own moves, action generators. Guard such generators with `.when(signedIn)` from `../session.ts`.
- Relative imports need the `.ts` extension, or Bombadil fails to resolve them.
- Exported names must be unique across all modules. `export *` drops a clashing name silently; the typecheck mage runs first catches the clash as TS2308.
- Before it merges, make the property fail against a deliberate mutant (a planted bug or a broken variant of the property). A property that cannot fail is a defect.
- Typecheck and lint: `cd frontend && pnpm exec tsc -p tests/bombadil/tsconfig.json && pnpm exec eslint tests/bombadil`.

### Spec language traps

- `guard.implies(now(...))` evaluates the consequent even when the guard is false. A consequent that dereferences something that can be null makes the spec fail to load (`TypeError: cannot convert 'null' or 'undefined' to object`). Write one thunk with the guard inside it and return `true` early.
- A state with no available action ends the round with `Error: no actions available` and exit code 1. Keep the low-weight `Wait` in `exploration.ts`.
- Extractors and custom action handlers run inside the page. Keep each one self-contained: no references to module-scope values (types are fine, they are erased).
