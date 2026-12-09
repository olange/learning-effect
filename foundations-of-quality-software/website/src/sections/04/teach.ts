// Data for section 04's teach page, built at build time from the snippets and the captured
// StrykerJS runs. The page's frontmatter only wires these into components.
import { highlight } from "../../lib/highlight.ts"
import { inline } from "../../lib/inline.ts"
import { slice } from "../../lib/snippets.ts"
import { applyMutant, coverageTable, pct, run, strykerVersion, survivors, tally, testCounts, type CapturedMutant, type CapturedRun } from "./captured.ts"
import type { SuiteView, SurvivorView } from "./TwoSuites.tsx"
import type { TriageCard } from "./Triage.tsx"
import type { ScoreMove } from "./ScoreTarget.tsx"

type Tone = "cmd" | "out" | "err" | "ok" | "muted"
export interface Line {
  readonly text: string
  readonly tone: Tone
}

export const capturedNote = `Captured from StrykerJS ${strykerVersion} and Node's test runner when the site was built.`

const code = (s: string) => `\`${s}\``

/** "`<= 7` became `< 7`": the smallest pair of strings that shows the change. */
export function changeLabel(m: CapturedMutant): string {
  if (m.mutator === "ConditionalExpression" || m.mutator === "CallExpression" || m.mutator === "BlockStatement") return `${code(m.original)} became ${code(m.replacement)}`
  // Trim the common prefix and suffix so "loan.daysOverdue <= 7" against "loan.daysOverdue < 7" shows "<= 7" and "< 7".
  const a = m.original
  const b = m.replacement
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  while (start > 0 && a[start - 1] !== " " && a[start - 1] !== ".") start--
  return `${code(a.slice(start) || a)} became ${code(b.slice(start) || b)}`
}

async function survivorViews(r: CapturedRun, fn: string): Promise<SurvivorView[]> {
  const views: SurvivorView[] = []
  for (const m of survivors(r)) {
    views.push({ id: m.id, line: m.line, mutator: m.mutator, labelHtml: inline(changeLabel(m)), codeHtml: await highlight(applyMutant(fn, m), { marks: [{ line: m.line, n: 1 }] }) })
  }
  return views
}

export async function twoSuites(): Promise<{ codeHtml: string; suites: SuiteView[] }> {
  const fn = slice("04/renew", "fn").code
  const suite = async (id: "a" | "b", name: string): Promise<SuiteView> => {
    const r = run(id)
    const t = tally(r)
    const counts = testCounts(r)
    return {
      id,
      name,
      file: r.test,
      testsHtml: await highlight(slice(`04/${r.test.replace(/\.ts$/, "")}`, "tests").code),
      testLine: `${counts.tests} tests: ${counts.pass} passed, ${counts.fail} failed`,
      coverage: coverageTable(r),
      score: pct(t.score),
      killed: t.detected,
      total: t.valid,
      survivors: await survivorViews(r, fn),
    }
  }
  return { codeHtml: await highlight(fn), suites: [await suite("a", "Suite A"), await suite("b", "Suite B")] }
}

/** StrykerJS's clear-text report as terminal lines, with blank runs collapsed. */
export function reportLines(id: CapturedRun["id"]): Line[] {
  const r = run(id)
  const lines: Line[] = [{ text: "npx stryker run", tone: "cmd" }]
  let blank = false
  let testsRan = false
  for (const text of r.clearText) {
    if (text.trim() === "") {
      if (!blank && lines.length > 1) lines.push({ text: "", tone: "out" })
      blank = true
      testsRan = false
      continue
    }
    blank = false
    if (text.startsWith("Tests ran:")) testsRan = true
    const tone: Tone = text.startsWith("[Survived]") || text.startsWith("[NoCoverage]") || text.startsWith("+ ")
      ? "err"
      : text.startsWith("- ") || testsRan || text.startsWith("Ran ")
        ? "muted"
        : text.includes("✓") || text.startsWith("All tests")
          ? "ok"
          : "out"
    lines.push({ text, tone })
  }
  while (lines.at(-1)?.text === "") lines.pop()
  return lines
}

/** The survivor the report beat asks about: canRenew's `<= 7` becoming `< 7`, from suite A's run. */
export function boundarySurvivor(): CapturedMutant {
  const m = survivors(run("a")).find((s) => s.mutator === "EqualityOperator" && s.original.includes("<= 7"))
  if (!m) throw new Error("Suite A no longer leaves the `<= 7` survivor. Update section 04's report beat.")
  if (survivors(run("a-plus")).some((s) => s.id === m.id || (s.line === m.line && s.replacement === m.replacement))) throw new Error("The added test no longer kills the `<= 7` survivor.")
  return m
}

const TRIAGE: ReadonlyArray<{ match: (m: CapturedMutant) => boolean; answer: TriageCard["answer"]; why: string }> = [
  {
    match: (m) => m.mutator === "EqualityOperator",
    answer: "test",
    why: "A loan exactly 7 days overdue should renew, and no test says so. Add that test.",
  },
  {
    match: (m) => m.mutator === "ConditionalExpression" && m.replacement === "true",
    answer: "mark",
    why: "The cache is skipped and the answer worked out again. No input gets a different answer; only the speed changes. Google's mutation tool, described just below, also treats a skipped cache lookup as equivalent and does not report it.",
  },
  {
    match: (m) => m.mutator === "CallExpression",
    answer: "mark",
    why: "The cache is never filled, so every call works the answer out again. Same answers for every input, more slowly.",
  },
  {
    match: (m) => m.mutator === "StringLiteral",
    answer: "let-go",
    why: "The log line is empty. A test could pin its text, but nothing reads it. Google's tool skips logging lines as uninteresting. Let it go, unless someone relies on that line.",
  },
]

export function triageCards(): TriageCard[] {
  const fn = slice("04/renew-loan", "fn").code.split("\n")
  const left = survivors(run("loan"))
  const cards = left.map((m) => {
    const rule = TRIAGE.find((t) => t.match(m))
    if (!rule) throw new Error(`No triage answer for survivor ${m.mutator} at line ${m.line}. Update TRIAGE in sections/04/teach.ts.`)
    const minus = (fn[m.line - 1] ?? "").trim()
    const plus = applyMutant(fn.join("\n"), m).split("\n")[m.line - 1]?.trim() ?? ""
    return { id: m.id, line: m.line, mutator: m.mutator, minus, plus, answer: rule.answer, whyHtml: inline(rule.why) }
  })
  if (cards.length !== TRIAGE.length) throw new Error(`renewLoan now leaves ${cards.length} survivors, not ${TRIAGE.length}.`)
  return cards
}

/** The marked run: what the disable comment did to the report. */
export function markedRun() {
  const before = tally(run("loan"))
  const after = tally(run("loan-marked"))
  const ignored = run("loan-marked").mutants.find((m) => m.status === "Ignored")
  if (!ignored) throw new Error("The marked renewLoan run has no ignored mutant.")
  return { before, after, ignored, beforePct: pct(before.score), afterPct: pct(after.score) }
}

/** What each move really did, from the captured runs: StrykerJS's score, and three plain node:test runs. */
export interface MoveFacts {
  readonly score: string
  readonly before: string
  readonly rewrite: boolean
  readonly bug: boolean
  readonly switchSet: boolean
}

function facts(id: CapturedRun["id"]): MoveFacts & { refused?: string; up: boolean; noScore: boolean } {
  const r = run(id)
  const before = tally(run("move-none"))
  const checks = r.checks
  if (!checks || !checks.original) throw new Error(`Captured run ${id} has no checks, or suite A fails on the original.`)
  if (r.failed) return { score: "none", before: pct(before.score), rewrite: checks.rewrite, bug: !checks.bug, switchSet: checks.switchSet, refused: r.failed.replace(/:\s*$/, "."), up: false, noScore: true }
  const t = tally(r)
  return { score: t.valid === 0 ? "none" : pct(t.score), before: pct(before.score), rewrite: checks.rewrite, bug: !checks.bug, switchSet: checks.switchSet, up: t.valid > 0 && t.score > before.score, noScore: t.valid === 0 }
}

export async function scoreMoves(): Promise<ScoreMove[]> {
  const h = async (key: string, region: string) => highlight(slice(key, region).code)
  const yesNo = (b: boolean) => (b ? "yes" : "no")
  const move = async (
    id: string,
    runId: CapturedRun["id"],
    label: string,
    does: string,
    file: string,
    code: [string, string],
    scoreText: (f: ReturnType<typeof facts>) => string,
    caught: string,
    fine = false,
  ): Promise<ScoreMove> => {
    const f = facts(runId)
    return {
      id,
      label,
      doesHtml: inline(does),
      file,
      html: await h(code[0], code[1]),
      scoreHtml: inline(scoreText(f)),
      rows: [
        { q: "Passes on a correct rewrite of `canRenew`", a: yesNo(f.rewrite), good: f.rewrite },
        { q: "Fails on a bug no mutant makes (`holds > 1` instead of `holds > 0`)", a: yesNo(f.bug), good: f.bug },
        { q: "Passes with `__STRYKER_ACTIVE_MUTANT__` set but no mutant active", a: yesNo(f.switchSet), good: f.switchSet },
      ].map((r) => ({ ...r, q: inline(r.q) })),
      caughtHtml: inline(caught),
      fine,
    }
  }
  const up = (f: ReturnType<typeof facts>) => (f.up ? `Yes: ${f.before} became ${f.score}.` : f.noScore ? `No score at all.` : `No: ${f.before} stayed ${f.score}.`)
  return [
    await move("edit", "move-edit", "Edit the code", "Replace the overdue rule, whose changes no test noticed, with `return true`. Its mutants go with it.", "renew.ts, edited", ["04/renew-edited", "fn"], up, "Comparing the code with the original. The task was the tests, and now a loan a month overdue renews."),
    await move("disable", "move-disable", "Disable them all", "One comment at the top of the file turns every mutant into an ignored one.", "renew.ts", ["04/renew-disabled", "fn"], (f) => (f.noScore ? `Every mutant is ignored, so StrykerJS has nothing to score: no score at all, where suite A had ${f.before}.` : up(f)), "Comparing the code with the original. Whether a mutant is equivalent is decided where the code is reviewed, with a reason."),
    await move("sniff", "move-sniff", "Fail under StrykerJS", "Add a test that fails whenever StrykerJS has a mutant switched on.", "score-sniff.test.ts", ["04/score-sniff.test", "move"], up, "Running the tests with `__STRYKER_ACTIVE_MUTANT__` set but no mutant active. They fail on correct code."),
    await move("hash", "move-hash", "Hash the source", "Add a test that fails if one byte of `renew.ts` differs from an approved copy.", "score-hash.test.ts", ["04/score-hash.test", "move"], (f) => `No: StrykerJS gives no score at all. It stops before scoring: “${f.refused ?? ""}” Its first run is on its own copy of the file, with every mutant built in, so the bytes differ from the approved copy even with no mutant switched on, and the hash test fails.`, "It fails on every change: the bug, but also the correct rewrite. Running the tests on a rewrite shows it checks how the file is written."),
    await move("reads", "move-reads", "Spy on the reads", "Add a test that records which fields `canRenew` reads, and in what order.", "score-reads.test.ts", ["04/score-reads.test", "move"], up, "Running the tests on a correct rewrite of the module, which reads the fields in another order. The authors of the Google study cited above, in \"Kill it, mark it, or let it go\", warn that tests like this are change detectors: they test the implementation, not the specification, and raise false alarms."),
    await move("golden", "move-golden", "A golden table", "Add a table of inputs and the answers the code gives today, each checked exactly.", "score-golden.test.ts", ["04/score-golden.test", "move"], up, "Yes, it is fine. It is a characterization test (section 03, \"Kinds of tests\"), written as a table in the test file instead of a golden file on disk: it records what the code answers today for chosen inputs, and fails if any answer changes. It checks answers, so a rewrite passes. It is fine here because the code is right. On wrong code it would pin the bug, and it catches only bugs on its rows.", true),
  ]
}

export { tally, run, pct }
