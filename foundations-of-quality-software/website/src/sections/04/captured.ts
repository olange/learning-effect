// Typed access to captured.json: real StrykerJS runs on section 04's teaching snippets, written by
// scripts/stryker-04.mjs. Never edit captured.json by hand; run the script again.
import captured from "./captured.json"

export type Status = "Killed" | "Survived" | "Timeout" | "NoCoverage" | "Ignored" | "RuntimeError" | "CompileError"

export interface CapturedMutant {
  readonly id: string
  readonly mutator: string
  readonly status: Status
  /** 1-based, in the code panel's numbering (the snippet's `fn` region). */
  readonly line: number
  readonly column: number
  /** The text StrykerJS replaced, and what it put there. */
  readonly original: string
  readonly replacement: string
  readonly statusReason?: string
}

export interface CapturedRun {
  readonly id: "a" | "a-plus" | "b" | "loan" | "loan-marked" | "move-edit" | "move-disable" | "move-sniff" | "move-hash" | "move-reads" | "move-golden" | "move-none"
  readonly module: string
  readonly test: string
  /** What `node --test --experimental-test-coverage` printed. */
  readonly tests: ReadonlyArray<string>
  /** What StrykerJS's clear-text reporter printed. */
  readonly clearText: ReadonlyArray<string>
  /** Wall time of the StrykerJS run, in seconds. */
  readonly seconds: number
  readonly mutants: ReadonlyArray<CapturedMutant>
  /** Plain node:test runs of the same test files: true when they pass. Only for the score-as-target moves. */
  readonly checks?: { readonly original: boolean; readonly rewrite: boolean; readonly bug: boolean; readonly switchSet: boolean }
  /** Why StrykerJS refused to score, when it did. */
  readonly failed?: string
}

const all = captured as unknown as { stryker: string; node: string; runs: ReadonlyArray<CapturedRun> }

export const strykerVersion: string = all.stryker
export const nodeVersion: string = all.node

export function run(id: CapturedRun["id"]): CapturedRun {
  const found = all.runs.find((r) => r.id === id)
  if (!found) throw new Error(`No captured StrykerJS run "${id}". Run node scripts/stryker-04.mjs.`)
  return found
}

/** Counts as StrykerJS reports them. Ignored mutants are left out of the score. */
export function tally(r: CapturedRun) {
  const count = (s: Status) => r.mutants.filter((m) => m.status === s).length
  const killed = count("Killed")
  const timeout = count("Timeout")
  const survived = count("Survived")
  const noCoverage = count("NoCoverage")
  const ignored = count("Ignored")
  const detected = killed + timeout
  const valid = detected + survived + noCoverage
  return { total: r.mutants.length, killed, timeout, survived, noCoverage, ignored, detected, valid, score: valid === 0 ? 0 : (100 * detected) / valid }
}

export const survivors = (r: CapturedRun): ReadonlyArray<CapturedMutant> => r.mutants.filter((m) => m.status === "Survived" || m.status === "NoCoverage")

/** The code with one mutant applied: its line, with the original text replaced. */
export function applyMutant(code: string, m: CapturedMutant): string {
  const lines = code.split("\n")
  const text = lines[m.line - 1] ?? ""
  const at = m.column - 1
  if (text.slice(at, at + m.original.length) !== m.original) throw new Error(`Mutant ${m.id} does not match line ${m.line}: ${text}`)
  lines[m.line - 1] = text.slice(0, at) + m.replacement + text.slice(at + m.original.length)
  return lines.join("\n")
}

/** "2 of 15" style score text, as StrykerJS prints it: two decimals. */
export const pct = (n: number) => `${n.toFixed(2)}%`

/** The coverage table rows from a captured test run, without Node's "ℹ " prefix. */
export function coverageTable(r: CapturedRun): ReadonlyArray<string> {
  const start = r.tests.findIndex((l) => l.includes("start of coverage report"))
  const end = r.tests.findIndex((l) => l.includes("end of coverage report"))
  return r.tests.slice(start + 1, end).map((l) => l.replace(/^ℹ /, ""))
}

/** "ℹ pass 4" and friends, as numbers. */
export function testCounts(r: CapturedRun) {
  const n = (k: string) => Number(r.tests.find((l) => l.startsWith(`ℹ ${k} `))?.split(" ")[2] ?? Number.NaN)
  return { tests: n("tests"), pass: n("pass"), fail: n("fail") }
}
