// Every measured number on the site, in one place. Each one names the document, section and row
// it comes from, so the site and the research cannot drift apart. Add numbers only from
// research/review-trials.md or authoring/website/MEASUREMENTS.md. The /sources/ page lists them all.
//
// LABELS ARE SHOWN ON THE PAGE (research/website-copy-critique-2.md, authoring/website/STYLE.md,
// "Questions, answers and labels"). Follow this convention for every entry:
//
// - Displayed fields (`label`, `technique`, `who`, `name`, `about`, `bugs`, `perDot`, `readers`, and any
//   other string a page or the /sources/ page renders) are written for an attendee who has only read
//   the site up to that point. Say "review" (never "read" as a noun), "inserted on purpose" (never
//   "planted"), "the improved test suite" with its `about` (never "hardened"), "four reviews of five
//   regressions each" (never "a round of four batch reads"), "five Opus reviews and one Haiku review"
//   (never "Opus 5, Haiku 1"). Never display: audit, read, round, trial kit, quick test, planted,
//   hardened, blind, frozen, "the suite's authors". Name a model in full the first time a page uses
//   it (Opus, Anthropic's Claude Opus model; Haiku, Anthropic's smaller, faster Claude model).
// - `record` (optional, never rendered) keeps the research record's own term for the same thing, so a
//   reader of this file can match it to the record. Put the authors' vocabulary there, not in a label.
// - `about` (optional) is a plain-words explanation a page shows beside a short `name` at its first
//   use, such as "the TypeScript compiler" beside `tsc`.
// - `Source.section` and `Source.row` are the record's own headings. They build the link target and
//   head the entry on /sources/. Never use them as link text: a page writes its link text in plain
//   words at the call site ("Source: the AI-review experiment, typed-errors row").
import { url } from "../lib/url.ts"

export interface Source {
  readonly doc: "research/review-trials.md" | "authoring/website/MEASUREMENTS.md"
  readonly section: string
  readonly row: string
}

const QUICK = "Quick test on the small codebase (2026-12-05)"
const TS7 = "The trial checks on TypeScript 7.0.2 (2026-12-06)"
const CONCLUSION = "Conclusion of the quick test"

const quick = (row: string): Source => ({ doc: "research/review-trials.md", section: QUICK, row })
const ts7 = (row: string): Source => ({ doc: "research/review-trials.md", section: TS7, row })
const measured = (section: string, row: string): Source => ({ doc: "authoring/website/MEASUREMENTS.md", section, row })

/** One trial: Opus reading the code against the technique run on the same planted bugs. */
export interface Trial {
  readonly id: string
  readonly technique: string
  /** Displayed: what kind of bugs were inserted, in plain words, without naming any one bug. */
  readonly bugs: string
  /** Displayed: what each AI review was given to read. Every copy had its tests removed. */
  readonly sees: string
  /** Displayed: what the automated check ran on. */
  readonly checkSees: string
  readonly planted: number
  readonly read: {
    readonly who: string
    /** Bugs found, one entry per read. */
    readonly found: ReadonlyArray<number>
    /** Wall time per read, as [low, high] in seconds. */
    readonly seconds: readonly [number, number]
    /** Tokens per read, as [low, high]. */
    readonly tokens: readonly [number, number]
    readonly source: Source
  }
  readonly check: {
    readonly name: string
    /** Displayed beside `name` at its first use. */
    readonly about: string
    /** The record's term, never displayed. */
    readonly record?: string
    readonly found: number
    readonly seconds: readonly [number, number]
    readonly source: Source
  }
  /**
   * A weaker version of the same check, where the trial measured one. For standard testing:
   * the host's original suite, before mutation testing improved it.
   */
  readonly baseline?: {
    readonly name: string
    readonly about: string
    readonly record?: string
    readonly found: number
    readonly source: Source
  }
}

export const trials = {
  types: {
    id: "types",
    sees: "a JavaScript copy of the server, with its types and its tests removed",
    checkSees: "the TypeScript version of the same code, with the same bugs",
    technique: "Type safety",
    bugs: "type errors: values that do not match the types the code declares",
    planted: 8,
    read: { who: "Opus", found: [8, 8], seconds: [69, 100], tokens: [97_000, 105_000], source: quick("types (JavaScript copy)") },
    check: { name: "tsc", about: "the TypeScript compiler", found: 8, seconds: [1.0, 1.1], source: ts7("types") },
  },
  errors: {
    id: "errors",
    sees: "the TypeScript code, with its tests removed",
    checkSees: "the same TypeScript code, with the same bugs",
    technique: "Typed errors",
    bugs: "error-handling mistakes: a failure not handled, or handled the wrong way",
    planted: 5,
    read: { who: "Opus", found: [3, 3, 4], seconds: [152, 171], tokens: [126_000, 137_000], source: quick("errors") },
    check: { name: "tsc", about: "the TypeScript compiler", found: 5, seconds: [1.0, 1.0], source: ts7("errors") },
  },
  lint: {
    id: "lint",
    sees: "the TypeScript code, with its tests removed",
    checkSees: "the same TypeScript code, with the same bugs",
    technique: "Linting",
    bugs: "mistakes that compile but that a lint rule detects",
    planted: 5,
    read: { who: "Opus", found: [5, 5, 5], seconds: [81, 121], tokens: [95_000, 129_000], source: quick("lint") },
    check: { name: "the linter", about: "the type-aware linter with the workshop's strict rules", record: "lint", found: 5, seconds: [1.5, 1.5], source: ts7("lint") },
  },
  properties: {
    id: "properties",
    sees: "the TypeScript code, with its tests removed",
    checkSees: "the same code, with the same bugs",
    technique: "Property tests",
    bugs: "mistakes in edge cases and in state that changes over time, in code that passes the compiler and the linter",
    planted: 4,
    read: { who: "Opus", found: [2, 2, 2], seconds: [122, 126], tokens: [112_000, 126_000], source: quick("properties") },
    check: { name: "the property tests", about: "two property tests, run with the server's example tests", record: "properties", found: 4, seconds: [2.8, 4.3], source: ts7("properties") },
  },
  testing: {
    id: "testing",
    sees: "the TypeScript code, with its tests removed. That removed the only written statement of each rule, but not every clue: a review could still infer a rule from names, from the README, or from how the surrounding code behaves, though nothing written down let it check its guess",
    checkSees: "the same code, with the same regressions",
    technique: "Standard testing",
    bugs: "regressions: changes that each break a rule stated only by a test, with no comment in the code; the server's improved test suite (after mutation testing added tests to it) states all six rules, and its original suite states five of them",
    planted: 6,
    read: { who: "Opus", found: [5, 6], seconds: [113, 125], tokens: [125_000, 125_000], source: quick("testing (kit's six regressions)") },
    check: { name: "the improved test suite", about: "the server's own test suite after mutation testing, the technique of section 04, added tests", record: "the hardened suite", found: 6, seconds: [2.8, 2.9], source: ts7("testing") },
    baseline: { name: "the original test suite", about: "the server's own test suite before mutation testing added tests", record: "the original suite", found: 5, source: quick("testing (kit's six regressions)") },
  },
} as const satisfies Record<string, Trial>

export type TrialId = keyof typeof trials

/** Repeated reviews of the same code, for the opening page's "same bugs each time?" beats. */
export const repeats = {
  errors: {
    label: "Typed errors",
    who: "Opus",
    /** Displayed: what the four dots are. */
    perDot: "one review",
    /** The record: one earlier audit (Results table) and three reads with the trial kit. */
    record: "one earlier audit and three kit reads",
    /** Of the four reviews, how many were made with `pnpm trial errors`; the other was an earlier run. */
    withKit: 3,
    planted: 5,
    reads: [4, 3, 3, 4],
    readSource: { doc: "research/review-trials.md", section: CONCLUSION, row: "Repeatability" } satisfies Source,
    check: { name: "tsc", about: "the TypeScript compiler", found: 5 },
    checkSource: quick("errors"),
  },
  regressions: {
    label: "Twenty regressions, written after the improved test suite was finished",
    record: "twenty blind regressions",
    who: "Opus",
    /** Each entry is one round of four batch reads, 494–562 s and about 500k tokens per round. */
    perDot: "four reviews of five regressions each",
    perDotRecord: "one round of four batch reads",
    reviewsPerDot: 4,
    regressionsPerReview: 5,
    planted: 20,
    reads: [14, 12, 13],
    readSource: quick("twenty blind regressions"),
    check: { name: "the improved test suite", about: "the server's own test suite after mutation testing, the technique of section 04, added tests; finished before these regressions were written and not changed for them", record: "the hardened suite, scored blind", found: 18 },
    checkSource: quick("twenty blind regressions"),
  },
} as const

/** Measurements taken for the site itself. See authoring/website/MEASUREMENTS.md. */
export const siteMeasurements = {
  beTheCompilerTsc: {
    seconds: 0.1,
    what: "tsc 7.0.2 on the 38-line \"be the compiler\" file",
    source: measured("Be the compiler", "tsc on src/snippets/00/be-the-compiler.ts"),
  },
} as const

/** Format a [low, high] range: "69–100 s", or "1.5 s" when both ends agree. */
export function range(values: readonly [number, number], unit: string, digits = 0): string {
  const [low, high] = values
  const fmt = (n: number) => n.toFixed(digits)
  return low === high ? `${fmt(low)} ${unit}` : `${fmt(low)}–${fmt(high)} ${unit}`
}

export function thousands(values: readonly [number, number]): string {
  const [low, high] = values.map((n) => Math.round(n / 1000))
  return low === high ? `about ${low}k` : `${low}–${high}k`
}

/** Anchor on the /sources/ page for a source. */
export function sourceAnchor(source: Source): string {
  return `${source.section} ${source.row}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}
export const sourceHref = (source: Source): string => url(`/sources/#${sourceAnchor(source)}`)

// ---------- 03: test time per level ----------
// Measured for the site on the trial kit's host. See "Test time per level" in
// authoring/website/MEASUREMENTS.md. Every figure is a median of five runs.
const LEVELS = "Test time per level"

export interface LevelTiming {
  readonly level: string
  /** The host's test file that stands for this level. */
  readonly file: string
  readonly what: string
  readonly tests: number
  /** Median per-test time over the file's tests, in ms. */
  readonly perTestMs: number
  /** The file's own time inside the runner, in ms. */
  readonly fileMs: number
  /** `vitest run` on this file alone, start to exit, in seconds. */
  readonly coldSeconds: number
  readonly source: Source
  readonly coldSource: Source
}

export const testLevels = {
  unit: {
    level: "Unit",
    file: "Domain.test.ts",
    what: "pure functions, nothing else",
    tests: 3,
    perTestMs: 1.03,
    fileMs: 3.0,
    coldSeconds: 0.46,
    source: measured(LEVELS, "Unit test"),
    coldSource: measured(LEVELS, "One file from a cold start"),
  },
  integration: {
    level: "Integration",
    file: "RoomChanges.test.ts",
    what: "one real service and its migrations (the scripts that create its database tables), on in-memory SQLite",
    tests: 3,
    perTestMs: 3.09,
    fileMs: 16.1,
    coldSeconds: 0.45,
    source: measured(LEVELS, "Integration slice"),
    coldSource: measured(LEVELS, "One file from a cold start"),
  },
  system: {
    level: "System, in-process",
    file: "Joining.test.ts",
    what: "the whole API through a web handler, on in-memory SQLite, no socket",
    tests: 8,
    perTestMs: 5.94,
    fileMs: 101.1,
    coldSeconds: 0.61,
    source: measured(LEVELS, "System test, in-process"),
    coldSource: measured(LEVELS, "One file from a cold start"),
  },
} as const satisfies Record<string, LevelTiming>

export const wholeSuite = {
  tests: 219,
  files: 33,
  seconds: 2.0,
  source: measured(LEVELS, "The whole suite"),
} as const

/** The host's own suite before mutation testing improved it, on the testing trial's six regressions. */
export const originalSuite = {
  found: 5,
  planted: 6,
  source: quick("testing (kit's six regressions)"),
  /** Test counts before and after mutation testing added tests (the record's "hardened suite"). */
  tests: 131,
  improvedTests: 217,
  testsSource: measured("The polling server's hardened suite", "Mutants"),
} as const

/** Published works sections 03 and 05 cite. */
export const testingWorks = {
  stewart: { id: "stewart-test-sizes", title: "Test Sizes", by: "Simon Stewart, Google Testing Blog", date: "2010-12-13", url: "https://testing.googleblog.com/2010/12/test-sizes.html" },
  meszaros: { id: "meszaros-xunit", title: "xUnit Test Patterns: Refactoring Test Code", by: "Gerard Meszaros", date: "2007", url: "http://xunitpatterns.com/Test%20Double.html" },
  wlaschin: { id: "wlaschin-choosing-properties", title: "Choosing properties for property-based testing", by: "Scott Wlaschin", date: "2014-12-12", url: "https://fsharpforfunandprofit.com/posts/property-based-testing-2/" },
} as const

/** Lines for the /sources/ page. */
export const levelSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  ...Object.values(testLevels).flatMap((l) => [
    { source: l.source, line: `${l.level} (${l.file}, ${l.tests} tests): ${l.perTestMs} ms per test (median), ${l.fileMs} ms for the file.` },
    { source: l.coldSource, line: `${l.level} (${l.file}) alone, from a cold start: ${l.coldSeconds} s.` },
  ]),
  { source: wholeSuite.source, line: `The kit host's whole suite, ${wholeSuite.tests} tests in ${wholeSuite.files} files: ${wholeSuite.seconds.toFixed(1)} s wall time for the test runner alone (vitest run). The closing's ${range(trials.testing.check.seconds, "s", 1)} for tests is longer because it is the time pnpm trial testing --check prints, which runs the suite through pnpm exec, start-up included. The ${wholeSuite.tests} tests are the improved suite's ${originalSuite.improvedTests} tests plus the tests added afterwards for the two regressions it missed, which do not count in its score of 18 of 20.` },
  { source: originalSuite.source, line: `Standard testing: the server's original test suite, before mutation testing added tests, found ${originalSuite.found} of ${originalSuite.planted}.` },
  { source: originalSuite.testsSource, line: `The server's test suite: ${originalSuite.tests} tests before mutation testing, ${originalSuite.improvedTests} after.` },
]

// ---------- 06 and 07: adversarial testing and evals ----------
// The evals trial is from research/review-trials.md. The rest are published figures, each quoted
// from its primary source; they are listed on /sources/ under "Published sources".
const EVALS = "Evals: agentic programming with and without an eval (2026-12-05)"
const RESULTS = "Results"

/** The evals trial: Opus on the cache ticket, five runs with an eval it could run and five without. */
export const evalTrial = {
  model: "Opus",
  withEval: { label: "With a visible grader", record: "With eval", runs: 5, clean: 5, seconds: [131, 240], meanSeconds: 186, tokens: [87_000, 99_000], source: { doc: "research/review-trials.md", section: EVALS, row: "With eval" } satisfies Source },
  /** The eval agreed with the hidden grader on 5 of the 6 earlier attempts. */
  evalAgreement: { agreed: 5, of: 6, source: { doc: "research/review-trials.md", section: EVALS, row: "Limits" } satisfies Source },
  withoutEval: { label: "Without a visible grader", record: "Without eval", runs: 5, clean: 3, failedRuns: [3, 5], seconds: [230, 289], meanSeconds: 260, tokens: [94_000, 114_000], source: { doc: "research/review-trials.md", section: EVALS, row: "Without eval" } satisfies Source },
} as const

/** Judges reading seven attempts at the cache ticket, against the held-out suite on the same attempts. */
export const evalJudges = {
  attempts: 7,
  real: 3,
  slips: 4,
  read: { who: "two Opus reviews and one Haiku review", record: "Opus 7, 7; Haiku 7", seconds: [110, 160], tokens: 115_000 },
  check: { name: "the hidden tests", record: "the held-out suite", seconds: 30 },
  source: { doc: "research/review-trials.md", section: RESULTS, row: "Evals" } satisfies Source,
} as const

/**
 * A model-based grader checked against labels: AI reviewers judging seven attempts at the
 * multi-answer ticket, scored against the corrected eval and the authors' adjudication (2 attempts
 * correct, 5 not). From the Results table's "Evals, round 2" row. Haiku was run twice.
 */
export const modelGraderCalibration = {
  attempts: 7,
  correct: 2,
  graders: [
    { who: "Opus", right: 7, falseAccepts: 0, falseRejects: 0 },
    { who: "Sonnet", right: 7, falseAccepts: 0, falseRejects: 0 },
    { who: "Haiku, first run", right: 6, falseAccepts: 0, falseRejects: 1 },
    { who: "Haiku, second run", right: 7, falseAccepts: 0, falseRejects: 0 },
  ],
  record: "Evals, round 2: Opus 7/7, Sonnet 7/7, Haiku 6/7 and 7/7 against the corrected eval",
  source: { doc: "research/review-trials.md", section: RESULTS, row: "Evals, round 2" } satisfies Source,
} as const

export interface Published {
  readonly id: string
  readonly title: string
  readonly by: string
  readonly date: string
  readonly url: string
}

export const curlBounty = {
  started: "April 2019",
  ended: "January 31, 2026",
  /** "somewhere north of 15%" of submissions confirmed, in the years before 2025. */
  confirmedBeforePct: 15,
  /** "below 5%" from 2025: "Not even one in twenty was real." */
  confirmed2025Pct: 5,
  confirmedVulnerabilities: 87,
  /** "over 100,000 USD" paid in all. */
  paidUsd: 100_000,
  source: { id: "curl", title: "The end of the curl bug-bounty", by: "Daniel Stenberg", date: "2026-01-26", url: "https://daniel.haxx.se/blog/2026/01/26/the-end-of-the-curl-bug-bounty/" } satisfies Published,
} as const

export const agenticPbt = {
  packages: 100,
  reports: 984,
  reviewed: 50,
  validPct: 56,
  reportablePct: 32,
  source: { id: "pbt", title: "Finding bugs across the Python ecosystem with Claude and property-based testing", by: "Maaz, DeVoe, Hatfield-Dodds and Carlini, Anthropic", date: "2026-01-14", url: "https://www.anthropic.com/research/property-based-testing" } satisfies Published,
  paper: { id: "pbt-paper", title: "Agentic Property-Based Testing: Finding Bugs Across the Python Ecosystem", by: "Maaz, DeVoe, Hatfield-Dodds and Carlini", date: "2025", url: "https://arxiv.org/abs/2510.09907" } satisfies Published,
} as const

export const metrRewardHacking = {
  /** o3 runs only (an earlier o3 version), on RE-Bench. */
  reBench: { model: "o3", runs: 128, hacked: 39 },
  source: { id: "metr", title: "Recent Frontier Models Are Reward Hacking", by: "METR", date: "2025-06-05", url: "https://metr.org/blog/2025-06-05-recent-reward-hacking" } satisfies Published,
} as const

export const evalsGuide = {
  /** The guide's worked example: 75% per trial, 3 trials, all pass about 42% of the time. */
  example: { p: 0.75, k: 3 },
  source: { id: "evals-guide", title: "Demystifying evals for AI agents", by: "Anthropic", date: "2026-01-09", url: "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents" } satisfies Published,
} as const

/** Lines for the /sources/ page. */
export const evalSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  ...[evalTrial.withEval, evalTrial.withoutEval].map((arm) => ({
    source: arm.source,
    line: `${arm.label}: ${arm.clean} of ${arm.runs} ${evalTrial.model} attempts passed the hidden tests, ${range(arm.seconds, "s")} (mean ${arm.meanSeconds} s), ${thousands(arm.tokens)} tokens per attempt.`,
  })),
  { source: evalTrial.evalAgreement.source, line: `The visible grader (pnpm eval) gave the same verdict as the hidden tests on ${evalTrial.evalAgreement.agreed} of the ${evalTrial.evalAgreement.of} earlier Opus attempts at the same ticket, made without it.` },
  { source: evalJudges.source, line: `Evals: ${evalJudges.attempts} agent attempts at the cache ticket (${evalJudges.real} left as written, ${evalJudges.slips} with one mistake each), judged by ${evalJudges.read.who}. Each review of all ${evalJudges.attempts} took ${range(evalJudges.read.seconds, "s")} and about ${evalJudges.read.tokens / 1000}k tokens; ${evalJudges.check.name} took about ${evalJudges.check.seconds} s and no model tokens.` },
  { source: modelGraderCalibration.source, line: "Evals, second ticket: AI reviewers judged 7 attempts at the multi-answer ticket, 2 correct by the corrected eval; Opus 7 of 7, Sonnet 7 of 7, Haiku 6 of 7 and then 7 of 7." },
]

/** Published sources for the /sources/ page, with what the site takes from each. */
export const publishedSources: ReadonlyArray<{ readonly source: Published; readonly lines: ReadonlyArray<string> }> = [
  {
    source: curlBounty.source,
    lines: [
      `Section 06: the bounty ran from ${curlBounty.started} to ${curlBounty.ended}: ${curlBounty.confirmedVulnerabilities} confirmed vulnerabilities and over $${curlBounty.paidUsd.toLocaleString("en-US")} paid.`,
      `Confirmed reports: "somewhere north of ${curlBounty.confirmedBeforePct}%" in earlier years, "below ${curlBounty.confirmed2025Pct}%" from 2025.`,
    ],
  },
  { source: agenticPbt.source, lines: [`Section 06: an agent wrote and ran property tests on over ${agenticPbt.packages} Python packages and wrote ${agenticPbt.reports} bug reports, each after a test of its own failed. Of ${agenticPbt.reviewed} checked by hand, ${agenticPbt.validPct}% were real bugs and ${agenticPbt.reportablePct}% were worth sending to maintainers.`] },
  { source: agenticPbt.paper, lines: ["Section 06: the paper behind the post, with the same figures."] },
  { source: metrRewardHacking.source, lines: [`Reward hacking in ${metrRewardHacking.reBench.hacked} of ${metrRewardHacking.reBench.runs} ${metrRewardHacking.reBench.model} runs on RE-Bench. The behaviours on the cheat cards are the ones this post reports.`] },
  { source: evalsGuide.source, lines: ["The terms task, trial, grader, transcript, outcome and eval suite, and the definitions of pass@k and pass^k."] },
  { source: testingWorks.stewart, lines: ["Google's small, medium and large test sizes, shown in section 03 as the post's table gives them."] },
  { source: testingWorks.meszaros, lines: ["The names of the test doubles in section 03: dummy, stub, spy, mock and fake."] },
  { source: testingWorks.wlaschin, lines: ["The seven property patterns in section 05, under their names from this post."] },
]

// ---------- 10: observability ----------
// Readers asked what caused an incident, with the run's telemetry and without it. From the
// Results table of research/review-trials.md. No tokens were recorded for these reads.
const OBS_RESULTS = "Results"

export interface TelemetryArm {
  readonly label: string
  readonly right: number
  readonly of: number
  /** Wall time per read, [low, high] in seconds, where recorded. */
  readonly seconds?: readonly [number, number]
}

export const telemetryTrials = {
  incidents: {
    label: "Three incidents, each with a different cause",
    readers: "five Opus reviews and one Haiku review",
    record: "Opus 5, Haiku 1",
    with: { label: "With telemetry", right: 6, of: 6, seconds: [37, 48] } satisfies TelemetryArm,
    without: { label: "Without telemetry", right: 0, of: 6, seconds: [100, 139] } satisfies TelemetryArm,
    source: { doc: "research/review-trials.md", section: OBS_RESULTS, row: "Observability" } satisfies Source,
  },
  secondApp: {
    label: "The polling server, with its own spans",
    readers: "one Opus review and one Haiku review",
    record: "Observability, second app: the Effect Days server; Opus 1, Haiku 1",
    with: { label: "With the app's spans", right: 2, of: 2 } satisfies TelemetryArm,
    without: { label: "Without spans", right: 1, of: 2 } satisfies TelemetryArm,
    source: { doc: "research/review-trials.md", section: OBS_RESULTS, row: "Observability, second app" } satisfies Source,
  },
} as const

/** Lines for the /sources/ page. */
export const telemetrySourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = Object.values(telemetryTrials).map((t) => ({
  source: t.source,
  line: `Section 10, AI diagnosis with and without telemetry. ${t.label} (${t.readers} in each group): ${[t.with, t.without].map((a: TelemetryArm) => `${a.label.toLowerCase()}, ${a.right} of ${a.of} named the real cause${a.seconds ? `, taking ${range(a.seconds, "s")} per review` : ""}`).join("; ")}.`,
}))

// ---------- 08 and 09: state machines and the live report ----------
// From the "Results" table of research/review-trials.md, and the 08 check timings in
// authoring/website/MEASUREMENTS.md.

const results0708 = (row: string): Source => ({ doc: "research/review-trials.md", section: "Results", row })

/** One group of AI reviews on the 76-line handout server with three races. */
export interface RaceReads {
  /** Displayed: what this group of reviews was given. */
  readonly label: string
  /** The record's term, never displayed. */
  readonly record?: string
  readonly reads: ReadonlyArray<{ readonly who: string; readonly found: number }>
}

export const stateMachineTrial = {
  planted: 3,
  check: { name: "linearizability check", found: 3 },
  rulesOnly: {
    label: "Given the server and the written rules",
    record: "Given only the rules",
    reads: [
      { who: "Opus", found: 3 },
      { who: "Sonnet", found: 3 },
      { who: "Haiku", found: 2 },
      { who: "Haiku", found: 2 },
      { who: "Haiku", found: 2 },
    ],
  } satisfies RaceReads,
  toldOverlap: {
    label: "Also told that requests can overlap",
    record: "Told that requests overlap",
    reads: [
      { who: "Opus", found: 3 },
      { who: "Haiku", found: 3 },
    ],
  } satisfies RaceReads,
  source: results0708("State machines"),
} as const

/** The two timings the 08 check prints, on the perfect solution, in ms per generated trace. */
export const stateMachineTimings = {
  machine: { label: "The pure machine, one generated command sequence", ms: [0.005, 0.005] as const },
  server: { label: "The server, one generated set of overlapping requests", ms: [0.224, 0.269] as const },
  source: measured("State machines", "pnpm check on the perfect 08 solution"),
} as const

/** The live report, round 2 (record: "Live report, round 2"): AI reviews given the user's sentence,
 *  against AI reviews given the recorded report. Every displayed field is in attendee words. */
export const liveReportTrial = {
  sentence: { label: "Given only the user's sentence", right: 2, of: 4, readers: "One Opus review and one Haiku review. Both users sent the same sentence, so each reviewer answered once for each user: four answers." },
  report: { label: "Given the recorded report", right: 3, of: 3, readers: "One Opus review and two Haiku reviews. Each report belongs to one user, so each reviewer answered once, for that user: three answers.", confidence: [70, 90] as const },
  source: results0708("Live report, round 2"),
} as const

export const stateMachineSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  {
    source: stateMachineTrial.source,
    line: `Section 08, AI review against the concurrency check on the exercise's 76-line server, which has ${stateMachineTrial.planted} races: the ${stateMachineTrial.check.name} found ${stateMachineTrial.check.found} of ${stateMachineTrial.planted}. ${[stateMachineTrial.rulesOnly, stateMachineTrial.toldOverlap].map((g: RaceReads) => `${g.label}, one result per review: ${g.reads.map((r) => `${r.who} ${r.found}`).join(", ")}`).join(". ")}.`,
  },
  {
    source: stateMachineTimings.source,
    line: `Section 08, the exercise's check run on a finished solution, time per generated history: ${stateMachineTimings.machine.label.toLowerCase()}, ${range(stateMachineTimings.machine.ms, "ms", 3)}; ${stateMachineTimings.server.label.toLowerCase()}, ${range(stateMachineTimings.server.ms, "ms", 3)}. The record calls a history a "trace".`,
  },
  {
    source: liveReportTrial.source,
    line: `Section 09, diagnosis from a sentence or a recorded report (the second run of this experiment): ${liveReportTrial.sentence.label.toLowerCase()}, ${liveReportTrial.sentence.right} of ${liveReportTrial.sentence.of} answers named the bug that user hit; ${liveReportTrial.report.label.toLowerCase()}, ${liveReportTrial.report.right} of ${liveReportTrial.report.of}, with each reviewer stating ${liveReportTrial.report.confidence[0]}–${liveReportTrial.report.confidence[1]}% confidence in its own answer.`,
  },
]

/** Published works and project pages that sections 07 to 10 cite in their text, for /sources/. */
export const laterSources: ReadonlyArray<{ readonly source: Published; readonly lines: ReadonlyArray<string> }> = [
  { source: { id: "strathern-1997", title: "‘Improving ratings’: audit in the British University system", by: "Marilyn Strathern, European Review 5(3), 305–321", date: "1997", url: "https://doi.org/10.1017/S1062798700002660" }, lines: ["Section 07's wording of Goodhart's law: when a measure becomes a target, it stops being a good measure. The idea is the economist Charles Goodhart's; this is Strathern's phrasing of it."] },
  { source: { id: "herlihy-wing-1990", title: "Linearizability: A Correctness Condition for Concurrent Objects", by: "Maurice Herlihy and Jeannette Wing, ACM TOPLAS 12(3)", date: "1990", url: "https://doi.org/10.1145/78969.78972" }, lines: ["The definition of linearizability used in section 08."] },
  { source: { id: "chassaing-decider", title: "Functional Event Sourcing Decider", by: "Jérémie Chassaing", date: "2021-12-17", url: "https://thinkbeforecoding.com/post/2021/12/17/functional-event-sourcing-decider" }, lines: ["The Decider pattern in section 08: decide and evolve as two pure functions."] },
  { source: { id: "porcupine", title: "Porcupine", by: "Anish Athalye, a linearizability checker in Go", date: "project page", url: "https://pkg.go.dev/github.com/anishathalye/porcupine" }, lines: ["One of the two real checkers section 08's linearizability drawing follows."] },
  { source: { id: "knossos", title: "Knossos", by: "Jepsen, a linearizability checker in Clojure", date: "project page", url: "https://github.com/jepsen-io/knossos" }, lines: ["The other checker section 08's drawing follows."] },
  { source: { id: "rr", title: "rr", by: "the rr project", date: "project page", url: "https://rr-project.org/" }, lines: ["Section 09's first example of record and replay: a Linux program recorded once and replayed exactly in a debugger."] },
  { source: { id: "replay-io", title: "Replay.io", by: "Replay", date: "project page", url: "https://www.replay.io/" }, lines: ["Section 09: recording a browser session to debug it later."] },
  { source: { id: "foundationdb-testing", title: "Simulation and Testing", by: "FoundationDB documentation", date: "project page", url: "https://apple.github.io/foundationdb/testing.html" }, lines: ["Section 09: a whole database cluster run in one deterministic simulation."] },
  { source: { id: "antithesis", title: "Antithesis", by: "Antithesis", date: "project page", url: "https://antithesis.com/" }, lines: ["Section 09: software run in a deterministic hypervisor, so every bug found replays."] },
  { source: { id: "sentry-session-replay", title: "Session Replay", by: "Sentry documentation", date: "project page", url: "https://docs.sentry.io/product/explore/session-replay/" }, lines: ["Section 09's example of session replay, which records what the user saw but does not rerun the code."] },
  { source: { id: "otel-semconv", title: "OpenTelemetry semantic conventions", by: "OpenTelemetry", date: "specification", url: "https://opentelemetry.io/docs/specs/semconv/" }, lines: ["The standard attribute names in section 10 (http.route, http.response.status_code, error.type, service.version, exception.type), and the rule that a server span's status stays unset on a 4xx reply."] },
  { source: { id: "honeycomb-bubbleup", title: "Identify Outliers with BubbleUp", by: "Honeycomb documentation", date: "product documentation", url: "https://docs.honeycomb.io/investigate/analyze/identify-outliers/" }, lines: ["The comparison in section 10's “Ask the traces”: each attribute's mix inside a selection against outside it."] },
]

// ---------- 01 and 02: typed errors and linting ----------
// From research/review-trials.md. The weaker reader's lint results are from the Results table;
// the typed-errors pattern is from "Conclusion of the quick test".

/** Typed errors: across four Opus reads, none found all five planted bugs. */
export const errorsNoFullRead = {
  reads: 4,
  planted: 5,
  readsWithAll: 0,
  /** Across the four reviews: bugs every review found, bugs half of them found, bugs none found. */
  foundByAll: 3,
  foundByHalf: 1,
  foundByNone: 1,
  /**
   * Which bugs each review found, by the record's bug numbers only (never their descriptions), in
   * the order of `repeats.errors.reads`: the earlier audit (4), then the three kit reads (3, 3, 4).
   * From "Typed errors, resolved": bugs 1, 4 and 5 found by every read; bug 2 by two of the four
   * (the audit, and the one kit read that found 4: "missed by two of the three repeats"); bug 3 by none.
   */
  byReview: [[1, 2, 4, 5], [1, 4, 5], [1, 4, 5], [1, 2, 4, 5]] as const,
  source: { doc: "research/review-trials.md", section: CONCLUSION, row: "Typed errors, resolved" } satisfies Source,
} as const

/** Linting: Haiku reading the same planted lint bugs, from the Results table. No bug is named.
 *  `diff` is the record's review of the change; `audit` is its review of the whole codebase with the
 *  change committed. Display them as "reviewing the change" and "reviewing the whole codebase". */
export const lintWeakReader = {
  who: "Haiku",
  about: "Anthropic's smaller, faster Claude model",
  planted: 5,
  diff: 3,
  audit: 2,
  /** In the diff read it missed the two most serious; in the audit it called one planted bug correct. */
  missedMostSerious: 2,
  source: { doc: "research/review-trials.md", section: "Results", row: "Linting" } satisfies Source,
} as const

export const errorsLintSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  { source: errorsNoFullRead.source, line: `Typed errors: no Opus review found all ${errorsNoFullRead.planted}, across ${errorsNoFullRead.reads} reviews. ${errorsNoFullRead.foundByAll} bugs were found by every review, ${errorsNoFullRead.foundByHalf} by half of them and ${errorsNoFullRead.foundByNone} by none.` },
  { source: lintWeakReader.source, line: `Linting: ${lintWeakReader.who} found ${lintWeakReader.diff} of ${lintWeakReader.planted} reviewing the change, missing the ${lintWeakReader.missedMostSerious} most serious, and ${lintWeakReader.audit} of ${lintWeakReader.planted} reviewing the whole codebase, where it called one of the inserted bugs correct.` },
]

// ---------- Closing ----------
/** The whole 08 `pnpm check` (all five steps), wall time over three runs. From the same entry
 *  in authoring/website/MEASUREMENTS.md as stateMachineTimings. */
export const stateMachineCheck = {
  seconds: [1.84, 2.07] as const,
  source: { doc: "authoring/website/MEASUREMENTS.md", section: "State machines", row: "pnpm check on the perfect 08 solution" } satisfies Source,
} as const

export const closingSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  { source: stateMachineCheck.source, line: `The whole 08 check, all five steps: ${range(stateMachineCheck.seconds, "s", 1)} wall time.` },
]

// ---------- 04: mutation testing ----------
// Published figures, each checked against its source in research/website-mutation-section.md.
// The site shows them as cited, on research cards, never as our measurements. They are listed on
// /sources/ under "Published sources".
export const publishedHref = (p: Published): string => url(`/sources/#published-${p.id}`)

export const mutationPapers = {
  demillo: { id: "demillo-1978", title: "Hints on Test Data Selection: Help for the Practicing Programmer", by: "DeMillo, Lipton and Sayward, IEEE Computer 11(4)", date: "1978", url: "https://doi.org/10.1109/C-M.1978.218136" },
  pezze: { id: "pezze-young-16", title: "Software Testing and Analysis, chapter 16: Fault-Based Testing", by: "Pezzè and Young", date: "2008", url: "https://www.cs.toronto.edu/~chechik/courses18/csc410/Ch16-FaultBasedTesting.pdf" },
  just: { id: "just-2014", title: "Are Mutants a Valid Substitute for Real Faults in Software Testing?", by: "Just, Jalali, Inozemtseva, Ernst, Holmes and Fraser, FSE", date: "2014", url: "https://homes.cs.washington.edu/~rjust/publ/mutants_real_faults_fse_2014.pdf" },
  inozemtseva: { id: "inozemtseva-2014", title: "Coverage Is Not Strongly Correlated with Test Suite Effectiveness", by: "Inozemtseva and Holmes, ICSE", date: "2014", url: "https://cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf" },
  mutgen: { id: "mutgen-2025", title: "Mutation-Guided Unit Test Generation with a Large Language Model", by: "Wang, Xu, Briand and Liu", date: "2025", url: "https://arxiv.org/html/2506.02954v6" },
  google2018: { id: "google-2018", title: "State of Mutation Testing at Google", by: "Petrović and Ivanković, ICSE-SEIP", date: "2018", url: "https://research.google/pubs/state-of-mutation-testing-at-google/" },
  google2021: { id: "google-2021", title: "Practical Mutation Testing at Scale: A view from Google", by: "Petrović, Ivanković, Fraser and Just", date: "2021", url: "https://arxiv.org/abs/2102.11378" },
  tian: { id: "tian-2024", title: "Large Language Models for Equivalent Mutant Detection: How Far Are We?", by: "Tian, Shu, Wang, Cao, Kamei and Chen, ISSTA", date: "2024", url: "https://arxiv.org/abs/2408.01760v1" },
  ach: { id: "ach-2025", title: "Mutation-Guided LLM-based Test Generation at Meta", by: "Foster, Gulati, Harman, Harper, Mao, Ritchey, Robert and Sengupta", date: "2025", url: "https://arxiv.org/abs/2501.12862" },
  achPost: { id: "ach-post-2025", title: "Revolutionizing software testing: Introducing LLM-powered bug catchers", by: "Meta Engineering", date: "2025-02-05", url: "https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/" },
  mutap: { id: "mutap-2023", title: "Effective Test Generation Using Pre-trained Large Language Models and Mutation Testing", by: "Dakhel et al.", date: "2023", url: "https://arxiv.org/abs/2308.16557" },
  strykerDisable: { id: "stryker-disable", title: "Disable mutants", by: "StrykerJS documentation", date: "checked 2026-12-06", url: "https://stryker-mutator.io/docs/stryker-js/disable-mutants/" },
  strykerConfig: { id: "stryker-config", title: "Configuration", by: "StrykerJS documentation", date: "checked 2026-12-06", url: "https://stryker-mutator.io/docs/stryker-js/configuration/" },
  strykerMutators: { id: "stryker-mutators", title: "Supported mutators", by: "Stryker Mutator documentation", date: "checked 2026-12-06", url: "https://stryker-mutator.io/docs/mutation-testing-elements/supported-mutators/" },
  strykerTap: { id: "stryker-tap", title: "TAP runner", by: "StrykerJS documentation", date: "checked 2026-12-06", url: "https://stryker-mutator.io/docs/stryker-js/tap-runner/" },
} as const satisfies Record<string, Published>

export const mutationLiterature = {
  inozemtseva: { suites: 31_000, systems: 5 },
  just: { faults: 357, mutants: 230_000, coupledPct: 73, newOperatorPct: 10, uncoupledPct: 17 },
  /** One HumanEval-Java subject, not an average. */
  mutgen: { coveragePct: 100, scorePct: 4, humanEvalPct: 89.5, leetCodePct: 89.1 },
  google2018: { engineers: 6_000, diffsPct: 30 },
  google2021: { unproductivePct: 85, productiveBeforePct: 15, productiveAfterPct: 89, developers: 24_000, mutants: 17_000_000 },
  tian: { f1GainPct: 35.69 },
  /** 73% is of the 191 tests engineers reviewed in two test-a-thons, not of all 571. */
  ach: { classes: 10_795, mutants: 9_095, tests: 571, acceptedPct: 73, reviewed: 191, precision: 0.95, recall: 0.96 },
  mutap: { scorePct: 93.57, moreFaultyPct: 28 },
} as const

const L4 = mutationLiterature
const P4 = mutationPapers
export const mutationSources: ReadonlyArray<{ readonly source: Published; readonly lines: ReadonlyArray<string> }> = [
  { source: P4.demillo, lines: ["The paper that proposed mutation analysis, cited in section 04."] },
  { source: P4.pezze, lines: ["The competent programmer hypothesis and the coupling effect, as section 04 states them; and Hamlet (1977) as an independent origin."] },
  { source: P4.just, lines: [`${L4.just.faults} real faults and ${L4.just.mutants.toLocaleString("en-US")} mutants: mutant detection correlates with real fault detection, independently of coverage. ${L4.just.coupledPct}% of the faults are coupled to mutants, ${L4.just.newOperatorPct}% would need a new or stronger operator, and ${L4.just.uncoupledPct}% are coupled to none.`] },
  { source: P4.inozemtseva, lines: [`${L4.inozemtseva.suites.toLocaleString("en-US")} test suites for ${L4.inozemtseva.systems} Java systems: with suite size controlled, coverage and effectiveness have "a low to moderate correlation", and coverage "should not be used as a quality target".`] },
  { source: P4.mutgen, lines: [`"Some test suites achieve 100% coverage but only 4% mutation score": one HumanEval-Java subject, with LLM-written tests. Mutation scores of ${L4.mutgen.humanEvalPct}% and ${L4.mutgen.leetCodePct}% with surviving mutants fed back into the prompt.`] },
  { source: P4.google2018, lines: [`Diff-based mutation testing in code review, used by ${L4.google2018.engineers.toLocaleString("en-US")} engineers on about ${L4.google2018.diffsPct}% of the diffs that have coverage.`] },
  { source: P4.google2021, lines: [`At first, even with sampling, developers judged ${L4.google2021.unproductivePct}% of reported mutants unproductive. Suppression raised the productive share from ${L4.google2021.productiveBeforePct}% to ${L4.google2021.productiveAfterPct}%. One mutant per line, over ${L4.google2021.developers.toLocaleString("en-US")} developers and about ${L4.google2021.mutants / 1_000_000} million mutants. Tests written to kill unproductive mutants become change detectors.`] },
  { source: P4.tian, lines: [`LLM-based equivalent-mutant detection improves F1 by ${L4.tian.f1GainPct}% on average over earlier detectors.`] },
  { source: P4.ach, lines: [`ACH: ${L4.ach.classes.toLocaleString("en-US")} Android Kotlin classes across seven platforms, ${L4.ach.mutants.toLocaleString("en-US")} mutants and ${L4.ach.tests} tests. Engineers accepted ${L4.ach.acceptedPct}% of the ${L4.ach.reviewed} tests they reviewed. Equivalence detector precision ${L4.ach.precision} and recall ${L4.ach.recall} after simple pre-processing.`] },
  { source: P4.achPost, lines: ["ACH writes mutants from a plain-text description of a concern, then tests that kill them."] },
  { source: P4.mutap, lines: [`MuTAP feeds surviving mutants back into the prompt: a mutation score of ${L4.mutap.scorePct}% on synthetic buggy code, and up to ${L4.mutap.moreFaultyPct}% more faulty human-written snippets detected.`] },
  { source: P4.strykerDisable, lines: ["The \"Stryker disable\" comment, and ignored mutants, which stay in the report but not in the score."] },
  { source: P4.strykerConfig, lines: ["The settings thresholds, incremental, mutate, ignorePatterns and tempDirName."] },
  { source: P4.strykerMutators, lines: ["The mutator table in section 04's reference, checked against the installed StrykerJS 10.1.1."] },
  { source: P4.strykerTap, lines: ["The TAP runner, which runs Node's own test runner, one process per test file."] },
]

// Measured for section 04 by its builder. See "Mutation testing, the site's own runs" in
// authoring/website/MEASUREMENTS.md. The teaching runs themselves are in src/sections/04/captured.json.
const MUT_SITE = "Mutation testing, the site's own runs"
export const mutationSiteRuns = {
  source: measured(MUT_SITE, "StrykerJS on section 04's teaching snippets"),
} as const

export const mutationCost = {
  /** Seconds before the first mutant runs, from the fit. */
  startup: 1.4,
  /** Seconds of test run per mutant, on one worker, from the fit. */
  perMutant: 0.111,
  /** StrykerJS's mutants per non-blank, non-comment line of the exercise module. */
  perLine: 1.2,
  mutants: 76,
  /** Wall time at 1 and at 8 workers, [low, high]. */
  oneWorker: [9.59, 9.79] as const,
  eightWorkers: [2.43, 2.51] as const,
  source: measured(MUT_SITE, "StrykerJS's cost per mutant, by number of workers"),
} as const

/** The polling server's suite strengthened with mutation testing, then run on twenty blind
 *  regressions. Copied into MEASUREMENTS.md from authoring/trials/regress20/RESULTS.md by the 04
 *  exercise's builder. Section 04's measured beat cites only this. */
export const mutationHardening = {
  mutants: 2_453,
  equivalent: 220,
  regressions: 20,
  original: { killed: 1_654, caught: 11 },
  hardened: { caught: 18 },
  /** Opus reading the code with the tests removed: three rounds of four batch reads. */
  reads: [14, 12, 13] as const,
  source: measured("The polling server's hardened suite", "Regressions caught, one regression at a time"),
  mutantsSource: measured("The polling server's hardened suite", "Mutants"),
} as const

/** StrykerJS on the 04 exercise module, measured by the exercise's builder: the perfect tests,
 *  through workshop/tools/mutation.mjs at 8 workers, five runs. */
export const exerciseStryker = {
  mutants: 76,
  valid: 75,
  handoutScorePct: 48,
  perfectScorePct: 100,
  /** The check's hidden bugs: the handout's tests catch none, the authors' tests all. */
  hidden: 6,
  handoutCaught: 0,
  perfectCaught: 6,
  seconds: [2.33, 2.45] as const,
  /** pnpm start and pnpm check, perfect and handout, three runs each. */
  startSeconds: [2.63, 2.69] as const,
  /** The redesigned check (mutants run as files), three runs each, handout and perfect. */
  checkSeconds: [4.10, 4.16] as const,
  source: measured("Mutation testing, the exercise", "StrykerJS on the exercise module"),
  startSource: measured("Mutation testing, the exercise", "pnpm start and pnpm check in 04-mutation-testing"),
  checkSource: measured("Mutation testing, the exercise", "pnpm check in 04-mutation-testing, with mutants as files"),
} as const

export const mutationSourceLines: ReadonlyArray<{ readonly source: Source; readonly line: string }> = [
  { source: mutationSiteRuns.source, line: "StrykerJS 10.1.1 on canRenew with suites A and B, on renewLoan, and on the six score-as-target moves, each also run with Node on a correct rewrite, on a bug StrykerJS does not make, and with StrykerJS's switch for “run a mutant” turned on but no mutant chosen, to check that the unchanged code still passes: every report, score, survivor and card result shown in section 04." },
  { source: exerciseStryker.source, line: `StrykerJS on the 04 exercise module: ${exerciseStryker.mutants} mutants (${exerciseStryker.valid} valid), the handout's tests score ${exerciseStryker.handoutScorePct}%, our finished tests 100%, in ${range(exerciseStryker.seconds, "s", 1)}.` },
  { source: exerciseStryker.startSource, line: `The whole 04 pnpm start: ${range(exerciseStryker.startSeconds, "s", 1)}.` },
  { source: exerciseStryker.checkSource, line: `The whole 04 pnpm check, mutants run as files: ${range(exerciseStryker.checkSeconds, "s", 1)}. The handout's tests catch ${exerciseStryker.handoutCaught} of ${exerciseStryker.hidden} hidden bugs, our finished tests ${exerciseStryker.perfectCaught}.` },
  { source: mutationHardening.mutantsSource, line: `The polling server: ${mutationHardening.mutants.toLocaleString("en-US")} mutants. The original suite killed ${mutationHardening.original.killed.toLocaleString("en-US")}; the improved suite, after an agent added tests with mutation testing, kills all but the ${mutationHardening.equivalent} mutants that the agent judged equivalent (unable to change the program's behaviour, so no test can kill them; see “Judged equivalent”).` },
  { source: mutationHardening.source, line: `Twenty regressions the agent that improved the suite never saw, run one at a time after the suite was committed: original suite ${mutationHardening.original.caught}, improved suite ${mutationHardening.hardened.caught}. Opus, reviewing the code without tests in three sets of four reviews each, one result per set: ${mutationHardening.reads.join(", ")}.` },
  { source: mutationCost.source, line: `StrykerJS on the 04 exercise module (${mutationCost.mutants} mutants): ${range(mutationCost.oneWorker, "s", 1)} on one worker, ${range(mutationCost.eightWorkers, "s", 1)} on eight. Fitted: ${mutationCost.startup} s of start-up and ${mutationCost.perMutant} s per mutant; ${mutationCost.perLine} mutants per line.` },
]
