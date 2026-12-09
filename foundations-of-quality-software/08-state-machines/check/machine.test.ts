import { Arbitrary, Effect } from "effect"
import assert from "node:assert/strict"
import { test } from "node:test"
import { decide, evolve, step } from "../src/machine.ts"
import { type Decision, type Command, initial, options, participants, pollIds, resultOf, type Room, tally, view } from "../src/model.ts"
import { situation, trace } from "./arbitrary.ts"

/** Every rule of the room, as a statement about one step. Returns the first one that is broken. */
function broken(before: Room, command: Command): string | undefined {
  const { result, room } = step(before, command)
  const was = before.status[command.pollId]
  const now = room.status[command.pollId]
  const expected = command._tag === "Activate"
    ? (was === "active" ? "Idle" : "Updated")
    : command._tag === "Close"
    ? (was === "active" ? "Updated" : "Idle")
    : (was === "active" && options[command.pollId].includes(command.option) ? "Updated" : "Rejected")
  if (result !== expected) return `${command._tag} on a poll that is ${was} must be ${expected}, not ${result}`
  if (result !== "Updated") return assertEqual(room, before) ? undefined : `${result} must leave the room alone`
  if (room.revision !== before.revision + 1) return "every change adds one to the revision"
  if (pollIds.filter((id) => room.status[id] === "active").length > 1) return "at most one poll is active"
  if (command._tag === "Activate" && now !== "active") return "an activated poll is active"
  if (command._tag === "Close" && now !== "closed") return "a closed poll is closed"
  if (command._tag !== "Respond" && !assertEqual(room.votes, before.votes)) return "only a response changes the votes"
  if (command._tag === "Respond" && !assertEqual(room.status, before.status)) return "a response never changes a status"
  for (const id of pollIds) {
    if (command._tag === "Activate" && id !== command.pollId && before.status[id] === "draft" && room.status[id] !== "draft") return "a draft stays a draft"
    if (command._tag === "Activate" && id !== command.pollId && before.status[id] !== "draft" && room.status[id] !== "closed") return "the other poll is closed"
    if (command._tag === "Close" && id !== command.pollId && room.status[id] !== before.status[id]) return "closing one poll leaves the other alone"
    const { counts, total } = tally(room, id)
    if (total !== Object.values(counts).reduce((sum, count) => sum + count, 0)) return "the counts add up to the total"
  }
  if (command._tag === "Respond") {
    const votes = { ...before.votes, [`${command.pollId}:${command.participantId}`]: command.option }
    if (!assertEqual(room.votes, votes)) return "a response sets that person's one vote on that poll, and no other"
    if (view(room, command.participantId).option !== command.option) return "the phone shows the vote that was just counted"
  }
}

function assertEqual(left: unknown, right: unknown): boolean {
  try {
    assert.deepStrictEqual(left, right)
    return true
  } catch {
    return false
  }
}

/** What the rules say a command means. Written from the rules, independently of your machine. */
function meaning(room: Room, command: Command): Decision {
  const active = room.status[command.pollId] === "active"
  if (command._tag === "Activate") {
    if (active) return { _tag: "Ignored" }
    return { _tag: "Opened", pollId: command.pollId, closing: pollIds.filter((id) => id !== command.pollId && room.status[id] === "active") }
  }
  if (command._tag === "Close") return active ? { _tag: "Closed", pollId: command.pollId } : { _tag: "Ignored" }
  if (!active || !options[command.pollId].includes(command.option)) return { _tag: "Refused" }
  return { _tag: "Voted", pollId: command.pollId, participantId: command.participantId, option: command.option }
}

/** The room the rules reach after these commands, frozen so that nothing can change it in place. */
function reach(history: ReadonlyArray<Command>): Room {
  let room = initial
  for (const command of history) room = apply(room, meaning(room, command))
  return freeze(room)
}

/** The rules' own consequences, used only to reach rooms. */
function apply(room: Room, decision: Decision): Room {
  const revision = room.revision + 1
  switch (decision._tag) {
    case "Ignored":
    case "Refused":
      return room
    case "Opened": {
      const status = { ...room.status }
      for (const id of decision.closing) status[id] = "closed"
      return { ...room, status: { ...status, [decision.pollId]: "active" }, revision }
    }
    case "Closed":
      return { ...room, status: { ...room.status, [decision.pollId]: "closed" }, revision }
    case "Voted":
      return { ...room, votes: { ...room.votes, [`${decision.pollId}:${decision.participantId}`]: decision.option }, revision }
  }
}

function freeze(room: Room): Room {
  Object.freeze(room.status)
  Object.freeze(room.votes)
  return Object.freeze(room)
}

type Situation = { readonly history: ReadonlyArray<Command>; readonly next: Command }

const timed = async (name: string, property: (situation: Situation) => Effect.Effect<boolean, string>) => {
  const runs = 2000
  const started = performance.now()
  const result = await Effect.runPromise(Arbitrary.checkEffect(situation, property, { runs }))
  console.log(`⏱ ${((performance.now() - started) / runs).toFixed(3)} ms per case (${name})`)
  assert.equal(Arbitrary.formatCheckFailure(result), undefined)
}

test("decide follows the rules, and only looks at the room", () =>
  timed("decide", ({ history, next }) => {
    const room = reach(history)
    let first: Decision
    try {
      first = decide(room, next)
    } catch (error) {
      return Effect.fail(`decide changed the room it was given: ${String(error)}`)
    }
    const expected = meaning(room, next)
    const sorted = (decision: Decision) => decision._tag === "Opened" ? { ...decision, closing: [...decision.closing].sort() } : decision
    if (!assertEqual(sorted(first), sorted(expected))) return Effect.fail(`${next._tag} must decide ${JSON.stringify(expected)}, not ${JSON.stringify(first)}`)
    if (!assertEqual(decide(room, next), first)) return Effect.fail("decide gives a different answer the second time")
    return Effect.succeed(true)
  }))

test("evolve applies exactly the decision, and every change adds one to the revision", () =>
  timed("evolve", ({ history, next }) => {
    const before = reach(history)
    const decision = meaning(before, next)
    let after: Room
    try {
      after = evolve(before, decision)
    } catch (error) {
      return Effect.fail(`evolve changed the room it was given: ${String(error)}`)
    }
    const fail = (rule: string) => Effect.fail(`${decision._tag}: ${rule}`)
    if (decision._tag === "Ignored" || decision._tag === "Refused") {
      return assertEqual(after, before) ? Effect.succeed(true) : fail("must leave the room alone")
    }
    if (after.revision !== before.revision + 1) return fail("every change adds one to the revision")
    const expectedStatus = decision._tag === "Opened"
      ? { ...before.status, ...Object.fromEntries(decision.closing.map((id) => [id, "closed"])), [decision.pollId]: "active" }
      : decision._tag === "Closed"
      ? { ...before.status, [decision.pollId]: "closed" }
      : before.status
    if (!assertEqual(after.status, expectedStatus)) return fail(`statuses must become ${JSON.stringify(expectedStatus)}, not ${JSON.stringify(after.status)}`)
    const expectedVotes = decision._tag === "Voted"
      ? { ...before.votes, [`${decision.pollId}:${decision.participantId}`]: decision.option }
      : before.votes
    if (!assertEqual(after.votes, expectedVotes)) return fail("only a vote changes the votes, and only that person's vote on that poll")
    return Effect.succeed(true)
  }))

test("step is decide, then evolve", () =>
  timed("step", ({ history, next }) => {
    const room = reach(history)
    const decision = decide(room, next)
    const stepped = step(room, next)
    if (!assertEqual(stepped.room, evolve(room, decision))) return Effect.fail("step's room is not evolve(room, decide(room, command))")
    if (stepped.result !== resultOf(decision)) return Effect.fail("step's result is not resultOf(decide(room, command))")
    return Effect.succeed(true)
  }))

test("every step follows the rules", async () => {
  assert.equal(participants.length, 2)
  const started = performance.now()
  const runs = 2000
  const result = await Effect.runPromise(Arbitrary.checkEffect(trace, (commands) => {
    let room: Room = initial
    for (const command of commands) {
      const rule = broken(room, command)
      if (rule) return Effect.fail(rule)
      room = step(room, command).room
    }
    return true
  }, { runs }))
  console.log(`⏱ ${((performance.now() - started) / runs).toFixed(3)} ms per trace`)
  assert.equal(Arbitrary.formatCheckFailure(result), undefined)
})
