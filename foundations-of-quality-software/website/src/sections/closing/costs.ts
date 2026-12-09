// The closing page's data: for each rung of the ladder, when it runs and what one run costs, and
// the defect classes for "pick your rungs". Every number comes from trials.ts; nothing here is
// typed in by hand. Which rung catches which class is the workshop's own judgement, not a measurement.
import {
  evalJudges,
  exerciseStryker,
  range,
  sourceHref,
  stateMachineCheck,
  telemetryTrials,
  thousands,
  trials,
  liveReportTrial,
  type Source,
  wholeSuite,
} from "../../data/trials.ts"

export interface Cost {
  /** What was timed, such as "tsc" or "the held-out suite". */
  readonly what: string
  /** "1.0–1.1 s", "0.224–0.269 ms per generated trace". */
  readonly text: string
  readonly tokens: string
  readonly href: string
  /** The longest measured run, in seconds, for the ladder picture's bar. */
  readonly high?: number
}

export interface RungCost {
  /** Index into `rungs` in ladder.ts. */
  readonly rung: number
  readonly when: string
  /** The machine's cost per run, or null when it was not timed. */
  readonly check: Cost | null
  /** Why there is no timing, when there is none. */
  readonly untimed?: string
  /** The same, in a few words, for the cost list above "Which check catches it?". */
  readonly short?: string
  /** What code the check was timed on, in a few words, for that list. */
  readonly where?: string
  /** Opus reading for the same defects, where a trial measured it. */
  readonly read: Cost | null
  /** A second read to set beside the first, for telemetry. */
  readonly readWithout?: Cost
  /** How many times as long the AI review took as the check, [low, high], where both were timed
   *  on the same bugs. Computed: the review's shortest over the check's longest, and the review's
   *  longest over the check's shortest. */
  readonly ratio?: readonly [number, number]
  /** Who did the AI review, when it was not one Opus review. */
  readonly reviewer?: string
  /** What the check and the AI reviews found, on the same bugs, where both were counted. */
  readonly found?: { readonly check: string; readonly review: string }
}

const secs = (s: readonly [number, number]) => range(s, "s", s[0] < 10 ? 1 : 0)
const check = (what: string, seconds: readonly [number, number], source: Source): Cost => ({ what, text: secs(seconds), tokens: "no tokens", href: sourceHref(source), high: seconds[1] })
const read = (t: { read: { seconds: readonly [number, number]; tokens: readonly [number, number]; source: Source } }): Cost => ({
  what: "Opus code review",
  text: range(t.read.seconds, "s"),
  tokens: `${thousands(t.read.tokens)} tokens`,
  href: sourceHref(t.read.source),
  high: t.read.seconds[1],
})
const found = (t: { planted: number; check: { found: number }; read: { found: ReadonlyArray<number> } }) => ({
  check: `${t.check.found} of ${t.planted}`,
  review: `${t.read.found.join(", ")} of ${t.planted}`,
})

const tel = telemetryTrials.incidents
const FULL = "the full polling server (about 4,500 lines)"

/** Review time over check time, [low, high]: the shortest review over the longest check, and the
 *  longest review over the shortest check. */
const ratioOf = (review: readonly [number, number], check: readonly [number, number]): readonly [number, number] => [
  Math.round(review[0] / check[1]),
  Math.round(review[1] / check[0]),
]
/** The same, to one decimal, for ratios too small to round to whole numbers honestly. */
const ratioOf1 = (review: readonly [number, number], check: readonly [number, number]): readonly [number, number] => [
  Math.round((review[0] / check[1]) * 10) / 10,
  Math.round((review[1] / check[0]) * 10) / 10,
]
const timed = (t: { read: { seconds: readonly [number, number] }; check: { seconds: readonly [number, number] } }) => ratioOf(t.read.seconds, t.check.seconds)

export const costs: ReadonlyArray<RungCost> = [
  {
    rung: 0,
    when: "When a person or agent reviews the code.",
    check: null,
    untimed: `In the comparison experiments, one AI review took ${readingSpan().seconds} and ${readingSpan().tokens}; human review was not timed.`,
    read: null,
  },
  { rung: 1, when: "As you type, and on every change.", check: check("tsc, the TypeScript compiler", trials.types.check.seconds, trials.types.check.source), read: read(trials.types), ratio: timed(trials.types), found: found(trials.types), where: FULL },
  { rung: 2, when: "As you type, and on every change.", check: check("tsc, the TypeScript compiler", trials.errors.check.seconds, trials.errors.check.source), read: read(trials.errors), ratio: timed(trials.errors), found: found(trials.errors), where: FULL },
  { rung: 3, when: "Before every commit.", check: check(trials.lint.check.name, trials.lint.check.seconds, trials.lint.check.source), read: read(trials.lint), ratio: timed(trials.lint), found: found(trials.lint), where: FULL },
  { rung: 4, when: "On every change.", check: check(`${trials.testing.check.name}: ${trials.testing.check.about}`, trials.testing.check.seconds, trials.testing.check.source), read: read(trials.testing), ratio: timed(trials.testing), found: found(trials.testing), where: `${FULL}, its whole test suite, including the copy step (the suite alone runs in about ${wholeSuite.seconds.toFixed(1)} s)` },
  {
    rung: 5,
    when: "On changed files before completing a task or during review.",
    check: { what: `StrykerJS on one module, ${exerciseStryker.mutants} mutants, on eight workers (eight test processes running mutants in parallel)`, text: range(exerciseStryker.seconds, "s", 1), tokens: "no tokens", href: sourceHref(exerciseStryker.source), high: exerciseStryker.seconds[1] },
    where: "section 04's exercise module",
    read: null,
  },
  { rung: 6, when: "On every change.", check: check(trials.properties.check.name, trials.properties.check.seconds, trials.properties.check.source), read: read(trials.properties), ratio: timed(trials.properties), found: found(trials.properties), where: FULL },
  {
    rung: 7,
    when: "During investigation; keep reproducing tests in the suite afterward.",
    check: null,
    short: "not timed: tests written during an investigation, then run with the suite",
    untimed: "Investigation was not timed separately. Tests reproducing the discovered bugs run with the suite.",
    read: null,
  },
  {
    rung: 8,
    when: "On every agent's attempt.",
    check: { what: evalJudges.check.name, text: `about ${evalJudges.check.seconds} s`, tokens: "no tokens", href: sourceHref(evalJudges.source), high: evalJudges.check.seconds },
    read: { what: "an AI reviewer judging each attempt: two Opus reviewers and one Haiku reviewer, as in section 07's debrief", text: range(evalJudges.read.seconds, "s"), tokens: `about ${Math.round(evalJudges.read.tokens / 1000)}k tokens`, href: sourceHref(evalJudges.source), high: evalJudges.read.seconds[1] },
    ratio: ratioOf1(evalJudges.read.seconds, [evalJudges.check.seconds, evalJudges.check.seconds]),
    reviewer: "AI reviewer",
    where: "all 7 agent attempts at section 07's cache ticket, judged in one run, on the full polling server",
  },
  {
    rung: 9,
    when: "On every change.",
    check: { what: "the state-machines exercise's whole pnpm check, all five of its checks, on a finished solution", text: range(stateMachineCheck.seconds, "s", 1), tokens: "no tokens", href: sourceHref(stateMachineCheck.source), high: stateMachineCheck.seconds[1] },
    where: "section 08's exercise, a 76-line server",
    read: null,
  },
  {
    rung: 10,
    when: "After a user reports a failure.",
    check: null,
    short: "not timed: used after a user reports a failure",
    untimed: `Recording and replay costs were not measured. In section 09's experiment, AI reviewers given a recorded report named the bug in ${liveReportTrial.report.right} of ${liveReportTrial.report.of} answers; given only the sentence, in ${liveReportTrial.sentence.right} of ${liveReportTrial.sentence.of}.`,
    read: null,
  },
  {
    rung: 11,
    when: "Collect during operation; analyse the recorded evidence during investigation.",
    check: null,
    short: "not timed: collected while the app runs, read during an investigation",
    untimed: `Collection and storage costs were not measured. In section 10's experiment, AI diagnosis with recorded telemetry took ${range(tel.with.seconds ?? [0, 0], "s")} per review and named the cause in ${tel.with.right} of ${tel.with.of} reviews; without it, ${range(tel.without.seconds ?? [0, 0], "s")} and ${tel.without.right} of ${tel.without.of}.`,
    read: { what: "AI diagnosis with telemetry", text: range(tel.with.seconds ?? [0, 0], "s"), tokens: `${tel.with.right} of ${tel.with.of} right`, href: sourceHref(tel.source) },
    readWithout: { what: "AI diagnosis without telemetry", text: range(tel.without.seconds ?? [0, 0], "s"), tokens: `${tel.without.right} of ${tel.without.of} right`, href: sourceHref(tel.source) },
  },
]

/** The effort of writing each check, by rung index: the authors' judgement, not a measurement. */
export const setupCost: Readonly<Record<number, string>> = {
  1: "minutes: precise types, written as you go",
  2: "minutes: the failures each function can return, in its type",
  3: "an afternoon, once: choosing the rules; then none",
  4: "minutes per test",
  5: "an hour, once: configuring StrykerJS; then minutes per surviving mutant",
  6: "minutes to an hour per property: finding the rule worth stating",
  7: "minutes per attack, but someone has to think like an attacker",
  8: "hours: a hidden test suite the agent never sees",
  9: "an hour or more: designing the machine",
  10: "hours: recording at every edge, plus rules for personal data",
  11: "hours: instrumenting the code, plus somewhere to keep the spans",
}

/** The span of `ratio` over the five techniques where one Opus review and the check were timed on
 *  the same bugs, and the review tokens there. Computed for the closing page's answer. */
export function opusRatioSpan(): { low: number; high: number; tokens: readonly [number, number]; techniques: ReadonlyArray<string> } {
  const all = Object.values(trials)
  const ratios = all.map(timed)
  return {
    low: Math.min(...ratios.map((r) => r[0])),
    high: Math.max(...ratios.map((r) => r[1])),
    tokens: [Math.min(...all.map((t) => t.read.tokens[0])), Math.max(...all.map((t) => t.read.tokens[1]))],
    techniques: all.map((t) => t.technique),
  }
}

/** The eval judges' ratio to the hidden tests. */
export const judgeRatio = ratioOf1(evalJudges.read.seconds, [evalJudges.check.seconds, evalJudges.check.seconds])

/** Reading's range over every timed reader-against-check trial, for the Reading rung. */
export function readingSpan(): { seconds: string; tokens: string } {
  const all = Object.values(trials)
  const lo = Math.min(...all.map((t) => t.read.seconds[0]))
  const hi = Math.max(...all.map((t) => t.read.seconds[1]))
  const tlo = Math.min(...all.map((t) => t.read.tokens[0]))
  const thi = Math.max(...all.map((t) => t.read.tokens[1]))
  return { seconds: range([lo, hi], "s"), tokens: `${thousands([tlo, thi])} tokens` }
}

export type Cell = "owns" | "sometimes"

export interface DefectClass {
  readonly id: string
  /** The class of defect, as the ladder names it. */
  readonly name: string
  /** A concrete case of the class that the site has not shown, for the table's row. */
  readonly example: string
  /** Rung index to how well it catches this class. Missing means it does not. */
  readonly cells: Readonly<Record<number, Cell>>
  /** What the answer does and does not promise, where "built for it" needs a qualifier. */
  readonly note?: string
}

/** Rows of the matrix. Each class has one cheapest check built for it ("owns"). */
export const classes: ReadonlyArray<DefectClass> = [
  { id: "kind", name: "The wrong kind of value in the wrong place", example: "A function that closes a poll is handed a participant's id instead, and the wrong poll closes.", cells: { 1: "owns", 4: "sometimes", 0: "sometimes" } },
  { id: "unhandled", name: "A failure nobody handles", example: "The payment service can time out, and no code says what to tell the shopper, so the page spins forever.", cells: { 2: "owns", 4: "sometimes", 0: "sometimes" } },
  { id: "misuse", name: "Code that type-checks but misuses the language or a library", example: "The welcome email is started as a promise that nobody awaits, so sometimes it is never sent. The code compiles.", cells: { 3: "owns", 0: "sometimes" } },
  { id: "pinned", name: "Behaviour someone chose, broken by a later change", example: "Last month the team chose to sort tied scores by name. Today's refactor sorts them by id, and nobody notices.", cells: { 4: "owns", 6: "sometimes", 0: "sometimes" } },
  { id: "weak-test", name: "A test that passes on both the original code and a faulty mutation", example: "Every line of the discount code runs in the tests, yet changing its “>=” to “>” breaks no test.", cells: { 5: "owns", 0: "sometimes" }, note: "Surviving mutants identify changes the tests did not detect. Killing all generated mutants does not guarantee detection of faults those mutations do not represent." },
  { id: "unthought", name: "A stated rule that fails for some input nobody wrote down", example: "“Every user gets a reminder email” holds, except that the email crashes for names containing an emoji.", cells: { 6: "owns", 7: "sometimes", 0: "sometimes" } },
  { id: "edge", name: "A deliberately chosen edge case that violates the intended behaviour", example: "A reviewer suspects an empty basket can get a negative total, and the fix should not start until that is shown.", cells: { 7: "owns", 6: "sometimes", 0: "sometimes" }, note: "An adversarial test checks the input and rule it targets. Additional tests hidden from the repairer help evaluate behaviour beyond the demonstrated cases." },
  { id: "looks-done", name: "An agent's attempt that looks done and is not", example: "An agent reports “retry logic added, all tests green”; it had edited the failing test to expect the old behaviour.", cells: { 8: "owns", 4: "sometimes", 0: "sometimes" } },
  { id: "order", name: "A rule that breaks only when overlapping requests interleave in a certain order", example: "A refund is issued twice when a double-click sends two requests 3 ms apart.", cells: { 9: "owns", 6: "sometimes", 0: "sometimes" }, note: "Property tests over generated sequences of steps catch order-dependent bugs within one sequence, as in section 05. The state-machine check adds overlapping requests and asks whether some one-at-a-time order explains them, as in section 08." },
  { id: "one-user", name: "One user's failure, after they report it", example: "One customer writes “my order vanished after I changed my address”; nobody else has seen it.", cells: { 10: "owns", 11: "sometimes", 0: "sometimes" }, note: "Replay requires the relevant initial state, requests, and external inputs to have been recorded." },
  { id: "which-cause", name: "Which of several causes happened in production", example: "Sign-ups fell by a fifth overnight. It could be the new form, a slow email provider or a browser update.", cells: { 11: "owns" } },
  { id: "intent", name: "Whether it is the right thing to build", example: "The new export button works exactly as specified, and no customer wanted it.", cells: { 0: "owns" }, note: "No check can judge this. Only a person can, by reading and asking." },
]

/** The matrix's row order: fixed, and deliberately not the ladder's, so the answers do not run
 *  down a diagonal. */
const matrixOrder = ["order", "intent", "unhandled", "edge", "kind", "weak-test", "which-cause", "pinned", "looks-done", "misuse", "one-user", "unthought"] as const
export const matrixClasses: ReadonlyArray<DefectClass> = matrixOrder.map((id) => {
  const found = classes.find((c) => c.id === id)
  if (!found) throw new Error(`No defect class ${id}`)
  return found
})
