// Runs StrykerJS on one exercise folder with the workshop's own settings. `pnpm start` and `pnpm check`
// in 04-mutation-testing both use it. Try it on your own tests, from an exercise folder:
//
//   node ../tools/mutation.mjs src/<file>.ts [more files]
//
// It runs the mutants of those files against test/*.test.ts, and prints the score and the survivors.
// Any stryker.config.* in the folder is never read: the settings below are written to a file of their own.
import { availableParallelism, tmpdir } from "node:os"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { run } from "./steps.mjs"

/** StrykerJS keeps its sandboxes here, inside the folder. The workshop's .gitignore ignores `.check-*`. */
export const strykerTemp = ".check-stryker"

const core = dirname(fileURLToPath(import.meta.resolve("@stryker-mutator/core/package.json")))
const tapRunner = fileURLToPath(import.meta.resolve("@stryker-mutator/tap-runner"))

/**
 * Mutation-test `mutate` (paths relative to `dir`) against `testFiles`. Never throws.
 * Returns `{ ok, seconds, mutants, output }`. `mutants` is one row per mutant, in file and line order:
 * `{ file, line, mutator, original, replacement, status }`, with StrykerJS's status names.
 */
export function mutationTest(dir, { mutate, testFiles = ["test/*.test.ts"], timeout = 300_000 }) {
  const scratch = mkdtempSync(join(tmpdir(), "workshop-stryker-"))
  const report = join(scratch, "report.json")
  const config = join(scratch, "stryker.config.json")
  writeFileSync(config, JSON.stringify({
    testRunner: "tap",
    plugins: [tapRunner],
    tap: { testFiles, nodeArgs: ["--test-reporter=tap"] },
    mutate,
    coverageAnalysis: "off",
    // StrykerJS core rewrites the sandbox's tsconfig with TypeScript's old compiler API, which TypeScript 7
    // no longer has. It skips that step when the file is missing. Node strips the types itself.
    tsconfigFile: "no-tsconfig-for-stryker.json",
    ignorePatterns: ["check", "start.mjs", "README.md", "stryker.config.*", ".stryker*", ".check-*"],
    reporters: ["json"],
    jsonReporter: { fileName: report },
    tempDirName: strykerTemp,
    cleanTempDir: true,
    thresholds: { high: 100, low: 90, break: null },
    concurrency: Math.min(8, Math.max(2, availableParallelism() - 1)),
    incremental: false,
    logLevel: "error",
    fileLogLevel: "off"
  }))
  const started = performance.now()
  try {
    const result = run("node", [join(core, "bin", "stryker.js"), "run", config], dir, { timeout })
    const seconds = (performance.now() - started) / 1000
    if (!existsSync(report)) return { ok: false, seconds, mutants: [], output: result.output }
    return { ok: true, seconds, mutants: rows(JSON.parse(readFileSync(report, "utf8"))), output: result.output }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
    rmSync(join(dir, strykerTemp), { recursive: true, force: true })
  }
}

function rows(report) {
  const all = []
  for (const [file, { source, mutants }] of Object.entries(report.files)) {
    const lines = source.split("\n")
    for (const mutant of mutants) {
      const { start, end } = mutant.location
      const text = start.line === end.line
        ? lines[start.line - 1].slice(start.column - 1, end.column - 1)
        : [lines[start.line - 1].slice(start.column - 1), ...lines.slice(start.line, end.line - 1), lines[end.line - 1].slice(0, end.column - 1)].join("\n")
      all.push({ file, line: start.line, column: start.column, start, end, mutator: mutant.mutatorName, original: text, replacement: mutant.replacement ?? "", status: mutant.status })
    }
  }
  return all.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column || a.mutator.localeCompare(b.mutator) || a.replacement.localeCompare(b.replacement))
}

/**
 * StrykerJS's mutants of one file, without running anyone's tests: the file is mutation-tested in a scratch
 * folder against a test that does nothing, so every mutant survives. Only where each mutant is and what it
 * changes are used. Returns `{ ok, seconds, mutants, output }` as `mutationTest` does.
 */
export function mutantsOf(name, text) {
  const scratch = mkdtempSync(join(tmpdir(), "workshop-mutants-"))
  try {
    mkdirSync(join(scratch, "src"))
    mkdirSync(join(scratch, "test"))
    writeFileSync(join(scratch, "src", name), text)
    writeFileSync(join(scratch, "test", "nothing.test.ts"), 'import { test } from "node:test"\ntest("nothing", () => {})\n')
    return mutationTest(scratch, { mutate: [`src/${name}`], testFiles: ["test/nothing.test.ts"] })
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

/** `text` with one mutant applied: its replacement written over its location (lines and columns from 1). */
export function applyMutant(text, mutant) {
  const lines = text.split("\n")
  const offset = ({ line, column }) => lines.slice(0, line - 1).reduce((sum, each) => sum + each.length + 1, 0) + column - 1
  return text.slice(0, offset(mutant.start)) + mutant.replacement + text.slice(offset(mutant.end))
}

/**
 * Blanks out comments, strings and template literals (a template whole, `${}` included), keeping every
 * offset, so that what is left is code. `quoted[i]` is 1 where offset i is inside a string or template.
 * Good enough for the workshop's own modules, which use no regex literals.
 */
function codeOnly(text) {
  let code = ""
  const quoted = new Uint8Array(text.length)
  let at = 0
  const blank = (end, inString) => {
    code += text.slice(at, end).replace(/[^\n]/g, " ")
    if (inString) quoted.fill(1, at, end)
    at = end
  }
  while (at < text.length) {
    const two = text.slice(at, at + 2)
    if (two === "//") {
      const end = text.indexOf("\n", at)
      blank(end === -1 ? text.length : end, false)
    } else if (two === "/*") blank(text.indexOf("*/", at + 2) + 2, false)
    else if (text[at] === '"' || text[at] === "'" || text[at] === "`") {
      const quote = text[at]
      let end = at + 1
      while (end < text.length && text[end] !== quote) end += text[end] === "\\" ? 2 : 1
      blank(end + 1, true)
    } else {
      code += text[at]
      at += 1
    }
  }
  return { code, quoted }
}

/**
 * A harmless change, different every time: some local names renamed, and a comment line inserted at a
 * random place. What the module does is unchanged; its text and its hash are not predictable.
 * Only names that are declared with const, let or function, are not exported, and appear only as plain code
 * (never after a dot, as a key or a shorthand property, or inside a string or comment) are renamed.
 */
export function perturb(text, random = Math.random) {
  const token = () => Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0")
  const word = (name) => new RegExp(`(?<![\\w$])${name.replace(/\$/g, "\\$")}(?![\\w$])`, "g")
  const { code } = codeOnly(text)
  const declared = [...code.matchAll(/(?<!export\s+)\b(?:const|let|function)\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1])
  const exported = new Set([...code.matchAll(/\bexport\s+(?:const|let|function|type|interface)\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1]))
  const safe = [...new Set(declared)].filter((name) => {
    if (exported.has(name)) return false
    const inCode = [...code.matchAll(word(name))]
    if (inCode.length !== [...text.matchAll(word(name))].length) return false
    return inCode.every(({ index }) => {
      const before = code.slice(0, index)
      const after = code.slice(index + name.length)
      return !/\??\.\s*$/.test(before) && !/^\s*:/.test(after) && !(/[{,]\s*$/.test(before) && /^\s*[,}]/.test(after))
    })
  })
  let next = text
  for (const [index, name] of safe.entries()) {
    if (index > 0 && random() < 0.3) continue
    next = next.replace(word(name), `${name}_${token()}`)
  }
  // A comment line, at the start of a line that is not inside a string or a template literal.
  const { quoted } = codeOnly(next)
  const lines = next.split("\n")
  const starts = []
  let offset = 0
  for (const [index, line] of lines.entries()) {
    if (index === 0 || !quoted[offset - 1]) starts.push(index)
    offset += line.length + 1
  }
  lines.splice(starts[Math.floor(random() * starts.length)], 0, `// ${token()}${token()}`)
  return lines.join("\n")
}

/** The score the way StrykerJS defines it: detected ÷ (detected + survived + no coverage). Ignored mutants do not count. */
export function score(mutants) {
  const count = (...statuses) => mutants.filter((mutant) => statuses.includes(mutant.status)).length
  const detected = count("Killed", "Timeout")
  const missed = count("Survived", "NoCoverage")
  const valid = detected + missed
  return {
    detected,
    killed: count("Killed"),
    timeout: count("Timeout"),
    survived: count("Survived"),
    noCoverage: count("NoCoverage"),
    ignored: count("Ignored"),
    errors: count("RuntimeError", "CompileError"),
    valid,
    total: mutants.length,
    percent: valid === 0 ? 0 : (100 * detected) / valid
  }
}

/** One line per mutant: where it is, and what changed. Long or multi-line code is shortened. */
export function describe(mutant, { mutator = true } = {}) {
  const code = (text) => {
    const flat = text.replace(/\s+/g, " ").trim()
    return `\`${flat.length > 48 ? `${flat.slice(0, 47)}…` : flat}\``
  }
  const where = `${mutant.file.split("/").pop()}:${mutant.line}`
  return `${where}  ${mutator ? `${mutant.mutator}  ` : ""}${code(mutant.original)} became ${code(mutant.replacement)}`
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2)
  if (files.length === 0) {
    console.log("usage: node ../tools/mutation.mjs src/<file>.ts [more files], from an exercise folder")
    process.exit(2)
  }
  const result = mutationTest(process.cwd(), { mutate: files })
  if (!result.ok) {
    console.log(`StrykerJS did not finish:\n${result.output}`)
    process.exit(1)
  }
  const tally = score(result.mutants)
  console.log(`${tally.total} mutants in ${result.seconds.toFixed(0)} s: killed ${tally.killed}, timed out ${tally.timeout}, survived ${tally.survived}, no coverage ${tally.noCoverage}, ignored ${tally.ignored}`)
  console.log(`mutation score ${tally.percent.toFixed(2)}%`)
  const alive = result.mutants.filter((mutant) => mutant.status === "Survived" || mutant.status === "NoCoverage")
  if (alive.length > 0) console.log(`\nChanges no test noticed:\n${alive.map((mutant) => `  ${describe(mutant)}`).join("\n")}`)
}
