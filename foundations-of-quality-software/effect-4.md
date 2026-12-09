# Effect 4 names you will meet

The morning uses Effect 4.2.0. If you learned Effect 3, a few names have moved. This page lists the ones the exercises touch, so that you do not have to dig through `node_modules/effect/dist/*.d.ts` for them. It says what each name is, not where to use it.

The source with its doc comments is in `node_modules/effect/src/`. Your agent can read it there too.

## Renamed since Effect 3

| Effect 3 | Effect 4 |
| --- | --- |
| `Context.Tag`, `Effect.Service` | `Context.Service`: `class Room extends Context.Service<Room, Shape>()("Room") {}` |
| `Effect.catchAll` | `Effect.catch` |
| `Effect.async` | `Effect.callback` |
| `Effect.fork` | `Effect.forkChild` |
| `Effect.forkDaemon` | `Effect.forkDetach` |
| `Effect.makeSemaphore` | `Semaphore.make` (an Effect) or `Semaphore.makeUnsafe` (a plain value) |
| `Schema.Literal("a", "b")` | `Schema.Literals(["a", "b"])`. `Schema.Literal` takes one value. |
| `fast-check` through `Arbitrary.make` | `Arbitrary.schema`, `Arbitrary.checkEffect`, `Arbitrary.formatCheckFailure`, from `effect` itself |

## By module

- **`Brand`.** `Brand.Branded<number, "PollId">` is a number the compiler keeps apart from other numbers. `Brand.nominal<PollId>()` makes a constructor for it with no runtime check. Brands are erased when the program runs.
- **`Data`.** `class Gone extends Data.TaggedError("Gone")<{ readonly who: string }> {}` is an error with a `_tag`. Inside `Effect.gen`, `return yield* new Gone({ who })` fails with it.
- **`Effect`.**
  - `Effect.gen(function* () { ... })` runs effects in sequence with `yield*`.
  - `Effect.fn("name")(function* (...) { ... })` is a function whose body runs in a span called `name`. Arguments after the generator are applied to its result in order, like `.pipe(...)`: `Effect.fn("name")(function* () { ... }, Effect.tapError(log))`. `Effect.fnUntraced` is the same with no span.
  - `Effect.sync(() => ...)` runs a function that must not throw. If it throws, that is a defect, not a failure in `E`.
  - `Effect.catchTag("Gone", ...)` and `Effect.catchTags({ Gone: ..., Closed: ... })` handle failures by tag, and remove them from `E`.
  - `Effect.annotateCurrentSpan("poll.slug", slug)` adds an attribute to the span you are in.
  - `Effect.runPromise`, `Effect.runFork` start an effect from outside Effect. Inside an effect, `yield*` it instead.
- **`Exit`.** `Exit.findErrorOption(exit)` gives the typed failure, if any. `Exit.hasDies(exit)` says whether it died with a defect.
- **`Layer`.** `Layer.effect(Service, effect)` builds a service. `Layer.provide(other)` feeds one layer into another. `Effect.provide(layer)` gives an effect what it needs.
  - A layer can wrap another implementation of the same service. Section 09's recording idea, in Effect: an edge such as an exchange rate is a service, `class Rates extends Context.Service<Rates, { readonly usd: Effect.Effect<number> }>()("Rates") {}`. A recording layer reads the live one and writes each reply down: `Layer.effect(Rates, Effect.gen(function* () { const live = yield* Rates; return { usd: live.usd.pipe(Effect.tap((rate) => Effect.sync(() => tape.push(rate)))) } }))`, provided with `Layer.provide(RatesLive)`. A replaying layer is `Layer.succeed(Rates, { usd: ... })` that answers from the tape in order. The program asks for `Rates` and never changes; only the layer you provide does.
- **`Context.Reference`.** A service with a default value. Code whose context does not provide it gets the default.
- **`Schema`.** `Schema.Int`, `Schema.String`, `Schema.Literals([...])`, `Schema.Array(item)`, `Schema.Struct({ ... })`. `Schema.TaggedError` is the schema-backed cousin of `Data.TaggedError`, for errors that cross a wire.
- **`Semaphore`.** `semaphore.withPermit(effect)` runs the effect while holding one permit. It is a method, so call it on the semaphore rather than passing it around detached.
- **`Arbitrary`.**
  - `Arbitrary.schema(schema)` makes a generator from a schema.
  - `Arbitrary.checkEffect(generator, (value) => boolean | Effect<boolean>, { runs })` runs a property, 100 times by default, from a fresh random seed each time.
  - `Arbitrary.formatCheckFailure(result)` is `undefined` when the property held. Otherwise it reports how many runs it took, the smallest failing input the shrinker found (a bounded search, so small but not always the smallest possible), why it failed, and a `Replay` token. Pass that token back as `{ replay }` to rerun exactly that case.
  - `Arbitrary` is marked unstable in 4.2. Its API and its replay tokens may change in a minor release, so pin the version if you adopt it.
