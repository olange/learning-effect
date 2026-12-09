// @expect default 0
// The two functions src/report.ts exports in the 09 exercise, as the handout declares them. The real
// Booth, Reply and Report types are in the exercise's src/booth.ts and src/report.ts; these
// stand-ins only let the signatures type-check here.
type Reply = { readonly _tag: string }
type Booth = { readonly send: (request: { readonly _tag: string }) => Reply }
type MakeBooth = (newCode: () => string) => Booth

// #region signatures
/** What an agent gets when someone presses "Something went wrong". It travels as JSON. */
interface Report {
  readonly sentence: string
  // Add what a replay needs.
}

/** A booth that records what happens, and can file a report about itself. */
declare function instrument(makeBooth: MakeBooth, newCode: () => string): {
  readonly send: Booth["send"]
  readonly report: (sentence: string) => Report
}

/** Runs a report again, on a fresh booth, and returns every reply in order. */
declare function replay(report: Report, makeBooth: MakeBooth): Array<Reply>
// #endregion

export type { Report }
export { instrument, replay }
