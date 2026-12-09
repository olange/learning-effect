// @expect default 0
// A brute-force linearizability checker. Fine for a handful of operations; real checkers
// such as Porcupine and Knossos prune the search so it scales to thousands.

// #region types
/** One operation in a history: who called it, with what, what came back, and when. */
export interface Op<I, O> {
  readonly client: string
  readonly input: I
  readonly output: O
  /** When the call was made. */
  readonly call: number
  /** When the reply arrived. */
  readonly ret: number
}

/** The object as it should behave one operation at a time. */
export interface Model<S, I, O> {
  readonly init: S
  readonly step: (state: S, input: I) => { readonly state: S; readonly output: O }
}
// #endregion

// #region check
export function permutations<A>(items: ReadonlyArray<A>): Array<Array<A>> {
  if (items.length === 0) return [[]]
  return items.flatMap((item, i) => permutations(items.filter((_, j) => j !== i)).map((rest) => [item, ...rest]))
}

/** If b replied before a was called, b must come before a. */
export function respectsRealTime<I, O>(order: ReadonlyArray<Op<I, O>>): boolean {
  return order.every((a, i) => order.slice(i + 1).every((b) => b.ret >= a.call))
}

/** Run the order through the model. Does every reply match? */
export function explains<S, I, O>(order: ReadonlyArray<Op<I, O>>, model: Model<S, I, O>): boolean {
  let state = model.init
  for (const op of order) {
    const next = model.step(state, op.input)
    if (next.output !== op.output) return false
    state = next.state
  }
  return true
}

/** Linearizable if some one-at-a-time order respects real time and explains every reply. */
export function linearize<S, I, O>(history: ReadonlyArray<Op<I, O>>, model: Model<S, I, O>): ReadonlyArray<Op<I, O>> | undefined {
  return permutations(history).find((order) => respectsRealTime(order) && explains(order, model))
}
// #endregion
