# Workshop polling server

The server for a live audience polling app, written with Effect. Facilitators create Presentations and Polls, Participants join with a Join Code and respond, and Presenters follow results live. State is stored in SQLite.

## Layout

- `packages/domain/src/`: the shared domain models and the `HttpApi` definition, published in this workspace as `@workshop/domain`.
- `apps/workshop/src/server/`: the API handlers and the services behind them.
  - `Api.ts` implements the `HttpApi` groups.
  - `WorkshopRoom.ts` holds the room's rules. It reads and writes storage only through the services in `repositories/`, one per table or concern.
  - `RoomChanges.ts` owns the room's transactions and records each change, notifying listeners after the commit.
  - `LiveUpdates.ts` streams changes to clients.
  - `Auth.ts`, `ParticipantIdentity.ts`, `FacilitatorIdentity.ts` and `PresenterTokens.ts` identify callers.
  - `WorkshopConfig.ts` reads the Join Code and cookie key from config. `Alchemy.ts` defines `ALCHEMY_DEV`, the development-mode flag that turns on dev defaults and the stand-in Facilitator identity.
  - `Telemetry.ts` and `HttpTracing.ts` hold span attributes, metrics and HTTP tracing middleware.
  - `migrations/` holds the SQLite schema, one file per concern.
- `apps/workshop/test/`: integration tests that run the real API in-process against Node SQLite. `TestApp.ts` is the harness; `TestAccess.ts` signs Facilitator access tokens for the tests.

## Commands

Requires Node 24 or later and pnpm.

- `pnpm install`: install dependencies.
- `pnpm test`: run the whole test suite with Vitest. Run one file with `pnpm test Joining`.
- `pnpm typecheck`: type-check with `tsc` in strict mode.
- `pnpm lint`: lint with oxlint and its type-aware Effect rules, configured in `.oxlintrc.json`.
