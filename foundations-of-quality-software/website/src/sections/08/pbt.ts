// A tiny property-based test for the seat machine, run in the browser: generate random command
// sequences from a seed, fold them through decide and evolve, check three rules after every step,
// and shrink a failing sequence by dropping commands while it still fails.
import { evolve, initial, type Command, type Decision, type Seat, type Who } from "../../snippets/08/seat.ts"
import { mulberry32 } from "./strategies.ts"

export type Decide = (seat: Seat, command: Command) => Decision

export interface Invariant {
  readonly id: string
  readonly text: string
  readonly holds: (before: Seat, command: Command, decision: Decision, after: Seat) => boolean
}

const sameSeat = (a: Seat, b: Seat) => a._tag === b._tag && (a._tag === "Free" || (b._tag !== "Free" && a.by === b.by))

export const invariants: ReadonlyArray<Invariant> = [
  {
    id: "payer",
    text: "Only the person holding the seat can book it",
    holds: (before, command, decision) =>
      decision._tag !== "SeatBooked" || (before._tag === "Held" && before.by === command.who && decision.by === command.who),
  },
  {
    id: "owner",
    text: "A booked seat stays booked until its owner cancels",
    holds: (before, command, _decision, after) =>
      before._tag !== "Booked" || sameSeat(before, after) || (command._tag === "Cancel" && command.who === before.by),
  },
  {
    id: "refused",
    text: "A refused command changes nothing",
    holds: (before, _command, decision, after) => decision._tag !== "Refused" || sameSeat(before, after),
  },
]

const TAGS = ["Hold", "Pay", "Release", "Cancel"] as const
const PEOPLE: ReadonlyArray<Who> = ["ana", "ben"]

/** One random sequence of 1 to `size` commands, from a seed. */
export function generate(seed: number, size: number): ReadonlyArray<Command> {
  const random = mulberry32(seed)
  const length = 1 + Math.floor(random() * size)
  return Array.from({ length }, () => ({ _tag: TAGS[Math.floor(random() * TAGS.length)] ?? "Hold", who: PEOPLE[Math.floor(random() * 2)] ?? "ana" }))
}

export interface Failure {
  readonly commands: ReadonlyArray<Command>
  /** Index of the command after which a rule broke. */
  readonly at: number
  readonly invariant: Invariant
}

/** Fold the sequence through the machine; the first rule that breaks, if any. */
export function check(decide: Decide, commands: ReadonlyArray<Command>): Failure | undefined {
  let seat = initial
  for (const [at, command] of commands.entries()) {
    const decision = decide(seat, command)
    const after = evolve(seat, decision)
    const broken = invariants.find((inv) => !inv.holds(seat, command, decision, after))
    if (broken) return { commands, at, invariant: broken }
    seat = after
  }
  return undefined
}

/** Drop one command at a time, and swap people for Ana, while the sequence still fails. */
export function shrink(decide: Decide, failure: Failure): ReadonlyArray<Failure> {
  const steps: Array<Failure> = [failure]
  let current: Failure = { ...failure, commands: failure.commands.slice(0, failure.at + 1) }
  if (current.commands.length < failure.commands.length) steps.push(current)
  let progress = true
  while (progress) {
    progress = false
    const list = current.commands
    const candidates: Array<ReadonlyArray<Command>> = [
      ...list.map((_, i) => list.filter((__, j) => j !== i)),
      ...list.flatMap((c, i) => (c.who === "ben" ? [list.map((d, j) => (j === i ? { ...d, who: "ana" as const } : d))] : [])),
    ]
    for (const candidate of candidates) {
      if (candidate.length === 0) continue
      const found = check(decide, candidate)
      if (found) {
        current = { ...found, commands: found.commands.slice(0, found.at + 1) }
        steps.push(current)
        progress = true
        break
      }
    }
  }
  return steps
}
