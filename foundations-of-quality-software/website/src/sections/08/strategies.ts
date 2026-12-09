// A small timing simulation of the four strategies in src/snippets/08/safe-*.ts. Each request
// books one seat. A database trip takes a fixed time; requests arrive at a fixed rate. The
// numbers are illustrative: they show how the strategies differ, not how fast any real system is.

export type StrategyId = "lock" | "perSeat" | "optimistic" | "queue"

/** The window event "Check the server" sends for each handler it checks, so the strategy cards can show the verdict. */
export const CHECKED = "workshop-08-server-checked"

export interface CheckedVerdict { readonly id: string; readonly histories: number; readonly unexplained: number }

/** Every verdict sent so far, kept on the window so an island that hydrates later still sees them. */
export function checkedSoFar(): Array<CheckedVerdict> {
  const w = window as unknown as Record<string, Array<CheckedVerdict> | undefined>
  return (w[CHECKED] ??= [])
}

/** Record a verdict and announce it. */
export function announceChecked(v: CheckedVerdict): void {
  checkedSoFar().push(v)
  window.dispatchEvent(new CustomEvent(CHECKED, { detail: v }))
}

export interface Workload {
  /** How many requests arrive. */
  readonly requests: number
  /** Milliseconds between arrivals. */
  readonly gap: number
  /** Milliseconds per database trip. */
  readonly trip: number
  /** How many seats the requests spread over. Fewer seats, more collisions. */
  readonly seats: number
  readonly seed: number
}

export interface Outcome {
  /** When the last reply went out, in ms after the first request arrived. */
  readonly lastReply: number
  /** Mean time from arrival to reply, in ms. */
  readonly meanWait: number
  /** Database trips made, and how many of them were thrown away by a retry. */
  readonly trips: number
  readonly wasted: number
}

/** A seeded generator, so every run of the simulation is the same. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Arrival {
  readonly at: number
  readonly seat: number
}

function arrivals(w: Workload): ReadonlyArray<Arrival> {
  const random = mulberry32(w.seed)
  return Array.from({ length: w.requests }, (_, i) => ({ at: i * w.gap, seat: Math.floor(random() * w.seats) }))
}

function summarise(list: ReadonlyArray<Arrival>, done: ReadonlyArray<number>, trips: number, wasted: number): Outcome {
  const waits = list.map((a, i) => (done[i] ?? a.at) - a.at)
  return {
    lastReply: Math.max(...done),
    meanWait: waits.reduce((x, y) => x + y, 0) / waits.length,
    trips,
    wasted,
  }
}

/** Each request reads, then writes, while holding a lock; `key` picks which lock. */
function locked(w: Workload, key: (a: Arrival) => number): Outcome {
  const list = arrivals(w)
  const free = new Map<number, number>()
  const done = list.map((a) => {
    const start = Math.max(a.at, free.get(key(a)) ?? 0)
    const end = start + 2 * w.trip
    free.set(key(a), end)
    return end
  })
  return summarise(list, done, 2 * list.length, 0)
}

/** Read, decide, and write only if nobody wrote the seat since the read returned; else start again. */
function optimistic(w: Workload): Outcome {
  const list = arrivals(w)
  const done = list.map(() => 0)
  // Pending writes: when the write lands, when the read it depends on returned, which request.
  let pending = list.map((a, i) => ({ lands: a.at + 2 * w.trip, read: a.at + w.trip, i }))
  const lastCommit = new Map<number, number>()
  let trips = 0
  let wasted = 0
  while (pending.length > 0) {
    pending.sort((x, y) => x.lands - y.lands || x.i - y.i)
    const next = pending.shift()
    if (!next) break
    const seat = list[next.i]?.seat ?? 0
    trips += 2
    if ((lastCommit.get(seat) ?? -1) < next.read) {
      lastCommit.set(seat, next.lands)
      done[next.i] = next.lands
    } else {
      wasted += 2
      pending = [...pending, { lands: next.lands + 2 * w.trip, read: next.lands + w.trip, i: next.i }]
    }
  }
  return summarise(list, done, trips, wasted)
}

/** One writer holds the seats in memory, decides at once, and saves one change per trip, in order. */
function queue(w: Workload): Outcome {
  const list = arrivals(w)
  let free = 0
  const done = list.map((a) => {
    const start = Math.max(a.at, free)
    free = start + w.trip
    return free
  })
  return summarise(list, done, list.length, 0)
}

export function simulate(strategy: StrategyId, w: Workload): Outcome {
  switch (strategy) {
    case "lock":
      return locked(w, () => 0)
    case "perSeat":
      return locked(w, (a) => a.seat)
    case "optimistic":
      return optimistic(w)
    case "queue":
      return queue(w)
  }
}
