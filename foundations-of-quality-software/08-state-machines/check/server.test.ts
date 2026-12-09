// The server is right when everything it shows could have come from your machine, with the overlapping
// commands taken in some order, one at a time.
import { Arbitrary, Effect, Fiber } from "effect"
import assert from "node:assert/strict"
import { test } from "node:test"
import { isDeepStrictEqual } from "node:util"
import { step } from "../src/machine.ts"
import { type Command, initial, participants, type PollId, pollIds, type Result, type Tally, tally, view } from "../src/model.ts"
import { makeServer, type Server } from "../src/server.ts"
import { overlap } from "./arbitrary.ts"

/** Every `io` waits here until the schedule lets it finish. */
function makeSchedule(order: ReadonlyArray<number>) {
  const waiting: Array<() => void> = []
  let turn = 0
  const io = Effect.callback<void>((resume) => {
    waiting.push(() => resume(Effect.void))
  })
  const settle = Effect.promise(() => new Promise<void>((done) => setImmediate(done)))
  /** Lets io finish, one at a time, until `done`. A server may hand work between fibers without any io. */
  const drive = Effect.fnUntraced(function*(done: () => boolean) {
    for (let idle = 0; !done() && idle < 100;) {
      yield* settle
      if (waiting.length === 0) {
        idle += 1
        continue
      }
      idle = 0
      const [release] = waiting.splice(order[turn++ % order.length]! % waiting.length, 1)
      release!()
    }
  })
  return { io, drive, trips: () => turn }
}

const observe = (server: Server) => ({ tallies: pollIds.map(server.results), screens: participants.map(server.screen) })

function permutations<A>(items: ReadonlyArray<A>): Array<Array<A>> {
  if (items.length === 0) return [[]]
  return items.flatMap((item, index) => permutations(items.filter((_, other) => other !== index)).map((rest) => [item, ...rest]))
}

const run = Effect.fnUntraced(function*(before: ReadonlyArray<Command>, together: ReadonlyArray<Command>, order: ReadonlyArray<number>) {
  const { drive, io, trips } = makeSchedule(order)
  const server = makeServer(io)
  /** What the closing slide said, at the moment a close was done. */
  const closing: Array<{ readonly pollId: PollId; readonly slide: Tally }> = []
  const play = Effect.fnUntraced(function*(commands: ReadonlyArray<Command>) {
    closing.length = 0
    let finished = 0
    const handle = (command: Command) =>
      Effect.tap(server.handle(command), (result) =>
        Effect.sync(() => {
          finished += 1
          if (command._tag === "Close" && result === "Updated") closing.push({ pollId: command.pollId, slide: server.results(command.pollId) })
        }))
    const fibers = yield* Effect.forEach(commands, (command) => Effect.forkChild(handle(command), { startImmediately: true }))
    yield* drive(() => finished === commands.length)
    if (finished < commands.length) return yield* Effect.fail("the server stopped before it had answered everyone")
    return yield* Effect.forEach(fibers, Fiber.join)
  })
  yield* play([{ _tag: "Activate", pollId: 1 }])
  for (const command of before) yield* play([command])
  const actual = { results: yield* play(together), ...observe(server) }
  const reopened = together.some((command) => command._tag === "Activate")
  const moved = reopened ? [] : closing.filter(({ pollId, slide }) => !isDeepStrictEqual(slide, server.results(pollId)))
  if (trips() === 0) return yield* Effect.fail("the server never used its io")
  return { actual, moved }
})

/** What your machine says happens if the commands are taken in this order. */
function predict(before: ReadonlyArray<Command>, ordered: ReadonlyArray<readonly [number, Command]>) {
  const start: ReadonlyArray<Command> = [{ _tag: "Activate", pollId: 1 }, ...before]
  let room = start.reduce((room, command) => step(room, command).room, initial)
  const results: Array<Result> = []
  for (const [index, command] of ordered) {
    const next = step(room, command)
    room = next.room
    results[index] = next.result
  }
  return { results, tallies: pollIds.map((id) => tally(room, id)), screens: participants.map((who) => view(room, who)) }
}

test("every overlap could have happened one command at a time", async () => {
  const started = performance.now()
  let ran = 0
  const result = await Effect.runPromise(Arbitrary.checkEffect(overlap, ({ before, order, together }) =>
    Effect.gen(function*() {
      ran += 1
      const { actual, moved } = yield* run(before, together, order)
      if (moved.length > 0) return yield* Effect.fail({ "a closed poll changed after its closing slide": moved, server: actual })
      const possible = permutations([...together.entries()]).map((ordered) => predict(before, ordered))
      if (possible.some((prediction) => isDeepStrictEqual(prediction, actual))) return true
      return yield* Effect.fail({ "the server did": actual, "your machine allows one of": possible })
    }), { runs: 2000 }))
  console.log(`⏱ ${((performance.now() - started) / ran).toFixed(3)} ms per trace`)
  assert.equal(Arbitrary.formatCheckFailure(result), undefined)
})
