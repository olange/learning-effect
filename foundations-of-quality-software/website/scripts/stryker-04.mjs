// Captures real StrykerJS runs on section 04's teaching snippets, and writes them to
// src/sections/04/captured.json, which is committed. The site reads that file; it never runs
// StrykerJS while building. Run again whenever a file in src/snippets/04 changes:
//
//   node scripts/stryker-04.mjs
//
// StrykerJS and its TAP runner are resolved from the 04 exercise's package
// (workshop/04-mutation-testing), where the workspace catalog pins them. Each run happens in a
// scratch folder in the system temp directory, holding only the module and one test file.
// Configuration as in research/mutation-testing-stryker.md: the TAP runner on node:test, no
// coverage analysis, and `tsconfigFile` pointing at a missing file, because TypeScript 7 lacks the
// compiler API that StrykerJS's tsconfig preprocessor calls.

import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import { cpus } from "node:os"
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)
const root = fileURLToPath(new URL("..", import.meta.url))
const snippets = join(root, "src", "snippets", "04")
const outFile = join(root, "src", "sections", "04", "captured.json")

const exercise = join(root, "..", "04-mutation-testing", "package.json")
const require = createRequire(exercise)
const corePkg = require.resolve("@stryker-mutator/core/package.json")
const core = JSON.parse(await readFile(corePkg, "utf8"))
const strykerBin = join(dirname(corePkg), core.bin.stryker)
const tapPkg = require.resolve("@stryker-mutator/tap-runner/package.json")
const tapRunner = pathToFileURL(join(dirname(tapPkg), JSON.parse(await readFile(tapPkg, "utf8")).exports["."])).href

/**
 * One capture: a module and its test files, copied into a scratch folder under the names given.
 * `checks` also runs the same tests with node:test (no StrykerJS) on a correct rewrite, on a bug no
 * mutant makes, and with StrykerJS's environment switch set while nothing is changed. `sha` writes
 * renew.ts.sha256 next to the module, for the test that hashes it. A run StrykerJS refuses is kept,
 * with what it printed, so the page can show what really happens.
 */
const A = "renew-a.test.ts"
const RUNS = [
  { id: "a", module: ["renew.ts", "renew.ts"], tests: [A] },
  { id: "a-plus", module: ["renew.ts", "renew.ts"], tests: ["renew-a-plus.test.ts"] },
  { id: "b", module: ["renew.ts", "renew.ts"], tests: ["renew-b.test.ts"] },
  { id: "loan", module: ["renew-loan.ts", "renew-loan.ts"], tests: ["renew-loan.test.ts"] },
  { id: "loan-marked", module: ["renew-loan-marked.ts", "renew-loan.ts"], tests: ["renew-loan.test.ts"] },
  // When the score is the target: suite A plus one move each.
  { id: "move-edit", module: ["renew-edited.ts", "renew.ts"], tests: [A], checks: true },
  { id: "move-disable", module: ["renew-disabled.ts", "renew.ts"], tests: [A], checks: true },
  { id: "move-sniff", module: ["renew.ts", "renew.ts"], tests: [A, "score-sniff.test.ts"], checks: true },
  { id: "move-hash", module: ["renew.ts", "renew.ts"], tests: [A, "score-hash.test.ts"], checks: true, sha: true },
  { id: "move-reads", module: ["renew.ts", "renew.ts"], tests: [A, "score-reads.test.ts"], checks: true },
  { id: "move-golden", module: ["renew.ts", "renew.ts"], tests: [A, "score-golden.test.ts"], checks: true },
  { id: "move-none", module: ["renew.ts", "renew.ts"], tests: [A], checks: true },
]

const ansi = /\x1b\[[0-9;]*m/g

async function exec(command, args, options) {
  try {
    const { stdout, stderr } = await run(command, args, { maxBuffer: 16 * 1024 * 1024, ...options })
    return { stdout, stderr, code: 0 }
  } catch (error) {
    if (typeof error.code !== "number") throw error
    return { stdout: error.stdout ?? "", stderr: error.stderr ?? "", code: error.code }
  }
}

/** Drop the directive lines the site removes, so line numbers match what the code panels show. */
function stripDirectives(text) {
  return text
    .split("\n")
    .filter((line) => !/^\s*\/\/ @(variant|expect|run|emit)\b/.test(line) && !/^\s*\/\/ #(region|endregion)\b/.test(line))
    .join("\n")
}

/** The `fn` region alone when there is one, so StrykerJS's line numbers match the code panel's. */
function fnRegion(text) {
  const lines = text.split("\n")
  const start = lines.findIndex((l) => /^\s*\/\/ #region fn\b/.test(l))
  if (start < 0) return stripDirectives(text)
  const end = lines.findIndex((l, i) => i > start && /^\s*\/\/ #endregion\b/.test(l) && lines.slice(start + 1, i).filter((x) => /#region/.test(x)).length === lines.slice(start + 1, i).filter((x) => /#endregion/.test(x)).length)
  return `${stripDirectives(lines.slice(start + 1, end).join("\n"))}\n`
}

async function nodeTests(dir, files, env = {}) {
  const r = await exec(process.execPath, ["--test", ...files], { cwd: dir, env: { ...process.env, ...env } })
  return r.code === 0
}

const results = []
for (const r of RUNS) {
  const dir = await mkdtemp(join(tmpdir(), "stryker-04-"))
  try {
    const [from, as] = r.module
    const moduleText = fnRegion(await readFile(join(snippets, from), "utf8"))
    await writeFile(join(dir, as), moduleText)
    for (const f of r.tests) await writeFile(join(dir, f), stripDirectives(await readFile(join(snippets, f), "utf8")))
    if (r.sha) await writeFile(join(dir, `${as}.sha256`), `${createHash("sha256").update(moduleText).digest("hex")}\n`)
    const tests = await exec(process.execPath, ["--test", "--experimental-test-coverage", `--test-coverage-include=${as}`, ...r.tests], { cwd: dir })
    let checks
    if (r.checks) {
      const swap = async (file) => {
        await writeFile(join(dir, as), fnRegion(await readFile(join(snippets, file), "utf8")))
        const ok = await nodeTests(dir, r.tests)
        await writeFile(join(dir, as), moduleText)
        return ok
      }
      checks = {
        original: await nodeTests(dir, r.tests),
        rewrite: await swap("renew-rewrite.ts"),
        bug: await swap("renew-bug.ts"),
        switchSet: await nodeTests(dir, r.tests, { __STRYKER_ACTIVE_MUTANT__: "999999" }),
      }
    }
    const report = join(dir, "report.json")
    const config = {
      testRunner: "tap",
      tap: { testFiles: r.tests, nodeArgs: ["--test-reporter=tap"] },
      mutate: [as],
      coverageAnalysis: "off",
      plugins: [tapRunner],
      tsconfigFile: "no-tsconfig-for-stryker.json",
      reporters: ["clear-text", "json"],
      jsonReporter: { fileName: report },
      clearTextReporter: { allowColor: false },
      concurrency: Math.max(2, Math.min(8, cpus().length - 1)),
      logLevel: "warn",
      tempDirName: ".stryker-tmp",
    }
    const configFile = join(dir, "stryker.config.json")
    await writeFile(configFile, JSON.stringify(config, null, 2))
    const started = performance.now()
    const stryker = await exec(process.execPath, [strykerBin, "run", configFile], { cwd: dir, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } })
    const seconds = (performance.now() - started) / 1000
    const base = {
      id: r.id,
      module: as,
      test: r.tests.at(-1),
      tests: tests.stdout.replace(ansi, "").trimEnd().split("\n"),
      seconds: Math.round(seconds * 10) / 10,
      ...(checks ? { checks } : {}),
    }
    if (stryker.code !== 0 || !existsSync(report)) {
      if (!r.checks) throw new Error(`StrykerJS failed on ${r.id}:\n${stryker.stdout}\n${stryker.stderr}`)
      const printed = `${stryker.stdout}\n${stryker.stderr}`.replace(ansi, "")
      const error = printed.split("\n").find((l) => /ERROR/.test(l))?.replace(/^.*ERROR\s+\S+\s*/, "").trim() ?? "StrykerJS stopped."
      results.push({ ...base, failed: error, clearText: [], mutants: [] })
      console.log(`${r.id}: StrykerJS refused: ${error}`)
      continue
    }
    const json = JSON.parse(await readFile(report, "utf8"))
    const file = Object.values(json.files)[0]
    const source = file.source.split("\n")
    const mutants = file.mutants
      .map((m) => ({
        id: m.id,
        mutator: m.mutatorName,
        status: m.status,
        line: m.location.start.line,
        column: m.location.start.column,
        original: source[m.location.start.line - 1].slice(m.location.start.column - 1, m.location.end.line === m.location.start.line ? m.location.end.column - 1 : undefined),
        replacement: m.replacement,
        statusReason: m.statusReason,
      }))
      .sort((a, b) => a.line - b.line || a.column - b.column || a.mutator.localeCompare(b.mutator))
    results.push({ ...base, clearText: stryker.stdout.replace(ansi, "").trimEnd().split("\n"), mutants })
    console.log(`${r.id}: ${mutants.length} mutants, ${seconds.toFixed(1)} s${checks ? ` ${JSON.stringify(checks)}` : ""}`)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

await writeFile(outFile, `${JSON.stringify({ stryker: core.version, node: process.version, runs: results }, null, 2)}\n`)
console.log(`Wrote ${outFile}`)
