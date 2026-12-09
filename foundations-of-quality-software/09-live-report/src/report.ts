import type { Booth, Reply } from "./booth.ts"

/** What an agent gets when someone presses "Something went wrong". It travels as JSON. */
export interface Report {
  readonly sentence: string
}

type MakeBooth = (newCode: () => string) => Booth

/** A booth that can file a report about itself. */
export function instrument(makeBooth: MakeBooth, newCode: () => string) {
  const booth = makeBooth(newCode)
  return { send: booth.send, report: (sentence: string): Report => ({ sentence }) }
}

/** Runs a report again, on a fresh booth, and returns every reply in order. */
export function replay(_report: Report, _makeBooth: MakeBooth): Array<Reply> {
  return []
}
