// Section 04's beats that draw on trials.ts: the recall, the measured hardening run, the cost
// switch, the research cards, and the reference tables. No number here is typed by hand;
// each comes from trials.ts or from the captured StrykerJS runs.
import { mutants as lateFeeMutants } from "../../snippets/03/late-fee.ts"
import { exerciseStryker, mutationCost, mutationHardening, mutationLiterature as L, mutationPapers as P, publishedHref, range, sourceHref, wholeSuite, type Published } from "../../data/trials.ts"
import { strykerVersion } from "./captured.ts"

const cite = (p: Published) => ({ href: publishedHref(p), cite: `${p.by}, ${p.date}: “${p.title}”` })
const n = (x: number) => x.toLocaleString("en-US")

export const recall = { mutants: lateFeeMutants.map((m) => m.label) }

// ---------- What a stronger score caught ----------
const H = mutationHardening
const hardSources = [
  { label: "the mutation-testing experiment on the polling server: twenty regressions", href: sourceHref(H.source) },
  { label: "the mutation-testing experiment on the polling server: mutants killed", href: sourceHref(H.mutantsSource) },
]
export const hardening = {
  regressions: H.regressions,
  mutants: H.mutants,
  original: { killed: H.original.killed, caught: H.original.caught },
  hardened: { killed: H.mutants - H.equivalent, caught: H.hardened.caught },
  sources: hardSources,
  answer: `The improved suite caught ${H.hardened.caught} of the ${H.regressions} regressions, ${H.hardened.caught - H.original.caught} more than the original suite's ${H.original.caught}.`,
  note: `Mutants: ${n(H.mutants)} in all, made by the mutation tool the agent wrote for this server. It skips log and error messages, because a test that pins the wording of a log line checks how the code is written, not what it does (Google's mutation tool, described later on this page, does the same). The improved suite kills every mutant except ${n(H.equivalent)} that the agent judged equivalent. Regressions: the suite was committed, and not changed again, before any regression was run against it, and the agent that improved it never saw the regressions. Opus: one bar is one set of four separate Opus reviews, each given five of the twenty regressions; the bar is their total. These are the same three sets as the opening page's chart.`,
  opusIntro: `Opus, Anthropic's Claude Opus model, was given the server with the regressions in it and every test removed, and asked to find the regressions by reading the code, without running anything. We repeated this three times. Each set was four separate Opus reviews, each covering five of the twenty regressions, so each bar adds up four reviews.`,
  mutantTicks: [0, 500, 1000, 1500, 2000, 2500].filter((t) => t <= H.mutants),
  mutantBars: [
    { label: "Original suite", value: H.original.killed, series: "neutral" as const, valueLabel: `${n(H.original.killed)} (${Math.round((100 * H.original.killed) / H.mutants)}%)` },
    { label: "Improved suite", value: H.mutants - H.equivalent, series: "check" as const, valueLabel: `${n(H.mutants - H.equivalent)} (${Math.round((100 * (H.mutants - H.equivalent)) / H.mutants)}%)` },
  ],
  regressionBars: [
    { label: "Original suite", value: H.original.caught, series: "neutral" as const, valueLabel: `${H.original.caught}` },
    { label: "Improved suite", value: H.hardened.caught, series: "check" as const, valueLabel: `${H.hardened.caught}` },
  ],
  cardResult: `The improved suite caught ${H.hardened.caught} of the ${H.regressions} regressions it never saw, against ${H.original.caught} for the original suite, and killed ${Math.round((100 * (H.mutants - H.equivalent)) / H.mutants)}% of all ${n(H.mutants)} mutants, against ${Math.round((100 * H.original.killed) / H.mutants)}%.`,
  opusBars: H.reads.map((r, i) => ({ label: `Opus, set ${i + 1} of four reviews`, value: r, series: "reader" as const, valueLabel: `${r}` })),
  caption: `The suite that killed more mutants caught ${H.hardened.caught - H.original.caught} more regressions, on bugs nobody had shown the agent that improved it. Opus, reviewing the code without tests, found ${H.reads.join(", ")} of the ${H.regressions} in its three sets of reviews: fewer than the improved suite each time, and a different number each time.`,
}

// ---------- Cost and cadence ----------
// The one model for a StrykerJS run on the polling server, used by this section's switch and by
// section 03's cadence board, so the two pages agree: start-up, plus one run of the server's whole
// suite per mutant, shared across 8 workers. Every input is measured; the result is computed.
export const SERVER_WORKERS = 8
export const serverMutationSeconds = (mutants: number) => mutationCost.startup + (mutants * wholeSuite.seconds) / SERVER_WORKERS
export const serverMutationFormula = `start-up (${mutationCost.startup} s) + mutants × one run of the server's suite (${wholeSuite.seconds} s) ÷ ${SERVER_WORKERS} workers, as in section 04`

// One switch: the whole polling server against a 30-line change. Every input is measured; the
// result is computed with the formula the chart shows.
export const cost = {
  serverMutants: H.mutants,
  suiteSeconds: wholeSuite.seconds,
  startup: mutationCost.startup,
  perLine: mutationCost.perLine,
  diffLines: 30,
  workers: SERVER_WORKERS,
  exerciseSeconds: range(exerciseStryker.seconds, "s", 1),
  exerciseMutants: exerciseStryker.mutants,
  sources: [
    { label: "the polling server's mutants", href: sourceHref(H.mutantsSource) },
    { label: "the polling server's whole suite, timed", href: sourceHref(wholeSuite.source) },
    { label: "StrykerJS's start-up and mutants per line", href: sourceHref(mutationCost.source) },
  ],
}

// ---------- Research cards ----------
export const literature = {
  /** One line under the measured chart: coverage against mutation score, in published work. */
  inozemtseva: { suites: n(L.inozemtseva.suites), systems: L.inozemtseva.systems, ...cite(P.inozemtseva) },
  premise: {
    faults: L.just.faults,
    mutants: L.just.mutants,
    coupledPct: L.just.coupledPct,
    newOperatorPct: L.just.newOperatorPct,
    uncoupledPct: L.just.uncoupledPct,
    sourceHref: publishedHref(P.just),
    sourceLabel: `${P.just.by}, ${P.just.date}`,
  },
  google: {
    unproductive: L.google2021.unproductivePct,
    productiveBefore: L.google2021.productiveBeforePct,
    productiveAfter: L.google2021.productiveAfterPct,
    ...cite(P.google2021),
  },
  agents: [
    {
      claim: `${L.mutgen.coveragePct}% coverage, ${L.mutgen.scorePct}% score; with survivors fed back, ${L.mutgen.humanEvalPct}%`,
      detail: `This page's misconception, measured: tests a language model wrote for one HumanEval-Java problem (a published set of small Java programming exercises used to measure code-writing models) ran every line and noticed almost no mutant. That is one problem, not an average. MutGen shows the model the mutants its tests missed or never reached, and asks again; it averages ${L.mutgen.humanEvalPct}% on HumanEval-Java and ${L.mutgen.leetCodePct}% on LeetCode-Java. At Meta, ACH (Automated Compliance Hardening) works the same way from a plain-text concern such as privacy; engineers accepted ${L.ach.acceptedPct}% of the ${L.ach.reviewed} tests they reviewed (Foster et al., 2025).`,
      ...cite(P.mutgen),
    },
  ],
}

// ---------- Reference ----------
export const reference = {
  version: strykerVersion,
  /** A minimal stryker.config.json with the workshop runner's settings (tools/mutation.mjs). */
  config: JSON.stringify(
    {
      testRunner: "tap",
      plugins: ["@stryker-mutator/tap-runner"],
      tap: { testFiles: ["test/*.test.ts"], nodeArgs: ["--test-reporter=tap"] },
      mutate: ["src/feedback.ts"],
      coverageAnalysis: "off",
      tsconfigFile: "no-tsconfig-for-stryker.json",
      reporters: ["clear-text"],
    },
    null,
    2,
  ),
  settings: [
    { key: "testRunner", value: "\"tap\"", why: "The TAP runner runs Node's own test runner. Add the plugin `@stryker-mutator/tap-runner`." },
    { key: "tap.testFiles", value: "[\"test/*.test.ts\"]", why: "Each file runs in its own process, and counts as one test." },
    { key: "mutate", value: "[\"src/feedback.ts\"]", why: "The files to change. Name only the files in your diff to keep it fast." },
    { key: "coverageAnalysis", value: "\"off\"", why: "Run every test for every mutant." },
    { key: "tsconfigFile", value: "\"no-tsconfig-for-stryker.json\"", why: "A file that does not exist, and StrykerJS skips it without a warning. Otherwise it rewrites the tsconfig with TypeScript's old compiler API, which TypeScript 7 does not have. Node strips the types, so the tests need no tsconfig." },
    { key: "thresholds", value: "{ high: 100, low: 90, break: null }", why: "Colours in the report. With `break` set to a number, StrykerJS exits with an error below it." },
    { key: "ignorePatterns", value: "[\"check\", …]", why: "Files kept out of StrykerJS's sandbox copy." },
    { key: "incremental", value: "false", why: "`true` stores results in a file, and reruns only what changed." },
    { key: "reporters", value: "[\"json\"]", why: "Add `\"clear-text\"` for the report shown above." },
    { key: "concurrency", value: "cores − 1, at most 8", why: "How many test runs at once. The cost chart above shows what it buys." },
    { key: "plugins", value: "[<path to the TAP runner>]", why: "The runner resolves the TAP runner itself. In your own project, `[\"@stryker-mutator/tap-runner\"]`." },
  ],
  disable: "// Stryker disable next-line <Mutator>: <reason>\n// Stryker disable <Mutator>        (until the matching restore)\n// Stryker restore <Mutator>\n// Stryker disable all",
  disableNote: "Affected mutants are reported as `Ignored`, with the stated reason, and excluded from the score calculation.",
  mutators: [
    { name: "EqualityOperator", example: "`a <= b` becomes `a < b` or `a > b`" },
    { name: "ConditionalExpression", example: "a condition becomes `true` or `false`" },
    { name: "LogicalOperator", example: "`a && b` becomes `a || b`" },
    { name: "ArithmeticOperator", example: "`a + b` becomes `a - b`" },
    { name: "UnaryOperator, UpdateOperator", example: "`-a` becomes `+a`, `~a` becomes `a`; `i++` becomes `i--`" },
    { name: "AssignmentOperator", example: "`a += b` becomes `a -= b`" },
    { name: "BooleanLiteral", example: "`true` becomes `false`; `!a` becomes `a`" },
    { name: "StringLiteral", example: "`\"text\"` becomes `\"\"`" },
    { name: "ArrayDeclaration, ObjectLiteral", example: "`[1, 2]` becomes `[]`; `{ a: 1 }` becomes `{}`" },
    { name: "BlockStatement", example: "a block's body is removed" },
    { name: "CallExpression", example: "a call statement is removed; a lone call in an expression becomes `void 0`; `throw new …` is removed" },
    { name: "ArrowFunction", example: "`() => x` becomes `() => undefined`" },
    { name: "MethodExpression", example: "`toLowerCase` becomes `toUpperCase`; `filter`, `sort` or `trim` removed; `min` becomes `max`" },
    { name: "OptionalChaining", example: "`a?.b` becomes `a.b`" },
    { name: "Regex", example: "a regular expression is changed" },
  ],
  notMutated: "Not mutated: number literals, and methods the table does not list. A bug StrykerJS cannot make needs a test you think of yourself.",
  sources: [
    { label: "Supported mutators", href: publishedHref(P.strykerMutators) },
    { label: "Configuration", href: publishedHref(P.strykerConfig) },
    { label: "Disable mutants", href: publishedHref(P.strykerDisable) },
    { label: "TAP runner", href: publishedHref(P.strykerTap) },
  ],
}
