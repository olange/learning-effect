// "Check the server": run generated overlapping requests against a real seat handler, record each
// request's call time, reply time and reply, and ask the linearizability checker whether some
// one-at-a-time order of the seat's rules explains every reply. Runs in the browser, for real:
// the handlers are the page's own snippets, the store waits on real timers, and the checker is
// `linearize` from src/snippets/08/linearizable.ts. Short histories are tried first, so the first
// one the checker cannot explain is also the smallest it found.
import { initial, type Result, step, type Command, type Seat, type Who } from "../../snippets/08/seat.ts"
import type { Store } from "../../snippets/08/store.ts"
import { linearize, type Model, type Op } from "../../snippets/08/linearizable.ts"
import { handle as unsafe } from "../../snippets/08/unsafe.ts"
import { handle as perSeat } from "../../snippets/08/safe-lock-per-seat.ts"
import { handle as lock } from "../../snippets/08/safe-lock.ts"
import { handle as optimistic } from "../../snippets/08/safe-optimistic.ts"
import { handle as queue } from "../../snippets/08/safe-queue.ts"
import { mulberry32 } from "./strategies.ts"

export type HandlerId = "unsafe" | "lock" | "perSeat" | "optimistic" | "queue"

type Handler = (store: Store, id: string, command: Command) => Promise<Result>
const handlers: Record<HandlerId, Handler> = { unsafe, lock, perSeat, optimistic, queue }
let seatCounter = 0

/** What the phone is told: did the command change the seat? */
export type Reply = Result

/** One recorded request, with times in ms from the start of its history. */
export type Recorded = Op<Command, Reply>

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** An in-memory seat table where every call is one trip of 0 to 3 ms, chosen by the seed. */
function memoryStore(random: () => number): Store {
  const seats = new Map<string, { seat: Seat; version: number }>()
  const trip = () => sleep(Math.floor(random() * 4))
  return {
    read: async (id) => {
      await trip()
      return seats.get(id) ?? { seat: initial, version: 0 }
    },
    write: async (id, seat) => {
      await trip()
      seats.set(id, { seat, version: (seats.get(id)?.version ?? 0) + 1 })
    },
    writeIf: async (id, seat, version) => {
      await trip()
      if ((seats.get(id)?.version ?? 0) !== version) return false
      seats.set(id, { seat, version: version + 1 })
      return true
    },
  }
}

/** The seat's rules, one command at a time: the model the checker replays. */
const model: Model<Seat, Command, Reply> = {
  init: initial,
  step: (seat, command) => {
    const next = step(seat, command)
    return { state: next.seat, output: next.result }
  },
}

const people: ReadonlyArray<Who> = ["ana", "ben"]
const kinds: ReadonlyArray<Command["_tag"]> = ["Hold", "Hold", "Hold", "Pay", "Release"]

/** One generated history: `size` commands on seat 12A, most started together, some 1 ms apart. */
async function runOne(handler: Handler, size: number, random: () => number): Promise<ReadonlyArray<Recorded>> {
  const store = memoryStore(random)
  // A fresh seat id per history, so handlers that keep seats or locks in memory start clean.
  const seat = `12A-${++seatCounter}`
  const start = performance.now()
  const started: Array<Promise<Recorded>> = []
  for (let i = 0; i < size; i++) {
    const who = people[Math.floor(random() * people.length)] ?? "ana"
    const _tag = kinds[Math.floor(random() * kinds.length)] ?? "Hold"
    const command: Command = { _tag, who }
    const call = performance.now() - start
    started.push(handler(store, seat, command).then((result) => ({
      client: `${i + 1}`,
      input: command,
      output: result,
      call,
      ret: performance.now() - start,
    })))
    if (random() < 0.3) await sleep(1)
  }
  return Promise.all(started)
}

export interface CheckResult {
  readonly handler: HandlerId
  readonly histories: number
  readonly unexplained: number
  /** The first history the checker could not explain; the shortest, since short ones run first. */
  readonly smallest: ReadonlyArray<Recorded> | undefined
}

/** Run `perSize` histories of each size from 2 to 4 commands, shortest first. */
export async function checkServer(id: HandlerId, perSize: number, seed: number): Promise<CheckResult> {
  const random = mulberry32(seed)
  let histories = 0
  let unexplained = 0
  let smallest: ReadonlyArray<Recorded> | undefined
  for (let size = 2; size <= 4; size++) {
    for (let n = 0; n < perSize; n++) {
      const history = await runOne(handlers[id], size, random)
      histories++
      if (linearize(history, model) === undefined) {
        unexplained++
        smallest ??= history
      }
    }
  }
  return { handler: id, histories, unexplained, smallest }
}
