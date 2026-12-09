// @expect default 0
// Everything a program reads that it does not compute itself, behind one interface.

// #region edges
export interface Edges {
  /** The clock. */
  readonly now: () => number
  /** Random numbers. */
  readonly random: () => number
  /** Generated ids. */
  readonly id: () => string
  /** The order in which requests arrive. */
  readonly arrivals: (names: ReadonlyArray<string>) => Promise<ReadonlyArray<string>>
  /** A reply from another service over the network. */
  readonly rate: () => Promise<number>
  /** The environment: time zone, locale, settings. */
  readonly env: (name: string) => string
}
// #endregion

// #region tape
/** What came in at each edge, in order. */
export interface Tape {
  readonly now: Array<number>
  readonly random: Array<number>
  readonly id: Array<string>
  readonly arrivals: Array<ReadonlyArray<string>>
  readonly rate: Array<number>
  readonly env: Array<string>
}

export const emptyTape = (): Tape => ({ now: [], random: [], id: [], arrivals: [], rate: [], env: [] })
// #endregion

// #region record
const keep = <A>(list: Array<A>, value: A): A => {
  list.push(value)
  return value
}

/** Pass every call through to `live`, and write what it gave onto the tape. */
export function recording(live: Edges, tape: Tape): Edges {
  return {
    now: () => keep(tape.now, live.now()),
    random: () => keep(tape.random, live.random()),
    id: () => keep(tape.id, live.id()),
    arrivals: async (names) => keep(tape.arrivals, await live.arrivals(names)),
    rate: async () => keep(tape.rate, await live.rate()),
    env: (name) => keep(tape.env, live.env(name)),
  }
}
// #endregion

// #region replay
/** Answer every call from the tape, in the order it was written. */
export function replaying(recorded: Tape): Edges {
  const at = { now: 0, random: 0, id: 0, arrivals: 0, rate: 0, env: 0 }
  const next = <K extends keyof Tape>(edge: K): Tape[K][number] => {
    const value = recorded[edge][at[edge]++]
    if (value === undefined) throw new Error(`the tape has no more ${edge}`)
    return value
  }
  return {
    now: () => next("now"),
    random: () => next("random"),
    id: () => next("id"),
    arrivals: async () => next("arrivals"),
    rate: async () => next("rate"),
    env: () => next("env"),
  }
}
// #endregion
