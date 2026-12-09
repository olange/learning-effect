# Closing brief: 02 Linting

## Starting point

`pnpm run check`: 3 of 4 checks red. Strict `tsc` already passed.

- `.oxlintrc.json` turned 4 Effect Language Service rules `off` to ship a release.
- With those rules back on, the shared strict lint showed 4 errors in `src/vote.ts`.
- The session test failed: phones, database, slides and dashboard disagreed.

## Changes

`.oxlintrc.json`: removed the `rules` block, so only `extends: ["../.oxlintrc.json"]` remains.

`src/vote.ts`: one fix per rule.

| Rule | Mistake | What users saw | Fix |
|---|---|---|---|
| `effecttsgo/global-error-in-effect-failure` | `Effect.fail(new Error(...))` for an unknown option | Dashboard counted the refusal as `Error`, not `UnknownOption`; the phone crashed | `yield* new UnknownOption({ message })` |
| `effecttsgo/floating-effect` | `ballots.save(...)` was created, never run | Phone said "counted", but no row was saved | `yield* ballots.save(...)` |
| `effecttsgo/run-effect-inside-effect` | `Effect.runFork(slides.refresh(...))` | Refresh ran on a new runtime without the request's context: `Workshop` fell back to "nobody's workshop", so Livorno's slides were not refreshed | `yield* slides.refresh(...)` |
| `effecttsgo/try-catch-in-effect-gen` | `try/catch` around `yield* record(...)` | `try/catch` does not catch Effect failures, so refused votes crashed instead of showing a reply | `Effect.catchTags({ PollNotActive, UnknownOption })` returning `error.message` |

## Result

`pnpm run check`: all 4 checks green (strict `tsc`, all rules on and nothing suppressed, the workshop's strict lint, session test).

## Observation

Each mistake type-checked. Each disabled rule hid exactly one user-visible bug. Turning the bug-catching rules back on as errors found every bug, without a review.
