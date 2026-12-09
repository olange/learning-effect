# 01 · Typed errors: closing brief

## The exercise

> The exercise currently gives every failed vote the same response. Represent the expected failures, those a voter can do something about, as typed errors, handle each appropriately, and use the compiler to identify unhandled cases.

## Starting point: `pnpm check`

Both checks were red.

- **Type check** (`check/types.ts`): `cast` and `reply` returned plain `void` and `string`, so they had no error channel and `Failure<typeof cast>` resolved to `"not an Effect"`. The check expects `cast` to fail with exactly `ParticipantRemoved | PollNotActive | InvalidResponse`, and `reply` to fail with `never`.
- **Tests** (`check/replies.test.ts`): all three failed with `this still returns a plain value, not an Effect`. The old logic also had two bugs:
  - ben (removed) and dan (no such option) both got the generic "Something went wrong. Try again."
  - The database crash (eve) was caught and turned into a reply. The test wants it to stay a defect.

## The fix (`src/vote.ts`, commit `c0c97f5`)

1. **Expected errors**, the failures a voter can act on, each defined with `Data.TaggedError`: `ParticipantRemoved`, `PollNotActive` and `InvalidResponse`.
2. **`cast`** returns `Effect.Effect<void, ParticipantRemoved | PollNotActive | InvalidResponse>`. Each check returns `Effect.fail(...)` instead of throwing.
3. **The defect:** `room.save` runs inside `Effect.sync`, so a throwing database becomes a defect and stays out of the error channel. No voter can repair it.
4. **`reply`** is declared `Effect.Effect<string>`, with no error type. It handles every error with `Effect.catchTags`, one sentence each from `say`:

```ts
cast(room, ballot).pipe(
  Effect.as(say.counted),
  Effect.catchTags({
    ParticipantRemoved: () => Effect.succeed(say.removed),
    PollNotActive: () => Effect.succeed(say.closed),
    InvalidResponse: () => Effect.succeed(say.invalid)
  })
)
```

Effect version used: 4.2.0.

## Result

`pnpm check`: both checks green. `pnpm start`:

```
ada: Your vote was counted.
ben (removed): You are no longer in this workshop.
cleo (poll closed): This poll has closed, so your vote wasn't counted.
dan (no such option): That is not an option on this poll. Pick another.
eve (database down): CRASH disk I/O error. The on-call engineer is paged.
```

## The compiler finds unhandled cases

As a test, the `InvalidResponse` handler was removed for one run. `pnpm check` reported:

```
src/vote.ts(40,3): error TS2322: Type 'Effect<string, InvalidResponse, never>' is not assignable to type 'Effect<string, never, never>'.
  Type 'InvalidResponse' is not assignable to type 'never'.
```

The compiler names the missing handler and points at `reply`. The `Effect.Effect<string>` annotation makes this work. Without it, the inferred error type would grow to include `InvalidResponse` and nothing would complain. The file was restored after the test.

## Differences from the exercise page

The page shows failing with `yield* new PollNotActive()` inside `Effect.gen`. This solution uses early `return Effect.fail(...)` instead. The types and behaviour are the same.
