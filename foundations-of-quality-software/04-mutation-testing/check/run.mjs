import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { applyMutant, describe, mutantsOf, perturb, score } from "../../tools/mutation.mjs"
import { check, ensure, lint, tests, testsInCopies, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const file = "src/feedback.ts"
const suite = "test/feedback.test.ts"
const glob = ["test/*.test.ts"]
// The mutants StrykerJS 10.1.1 makes of the code you were given, with the settings in tools/mutation.mjs.
const mutants = { valid: 75, ignored: 1 }
const bar = 90
const allowed = new Set(["node:test", "node:assert", "node:assert/strict"])
const given = () => readFileSync(join(here, "check", "original", "feedback.ts"), "utf8")

const filesIn = (dir) => {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true }).map(String).filter((path) => statSync(join(dir, path)).isFile()).sort()
}
const firstDifference = (left, right) => {
  const a = left.split("\n")
  const b = right.split("\n")
  for (let line = 0; line < Math.max(a.length, b.length); line++) if (a[line] !== b[line]) return line + 1
  return 1
}
/** The first failing test in spec-reporter output, without its stack. */
const firstFailure = (output) => {
  const at = output.indexOf("failing tests:")
  const rest = at === -1 ? output : output.slice(at + "failing tests:".length)
  return rest.trim().split(/\n\s*\n/).slice(0, 2).join("\n").split("\n").filter((line) => !/^\s+at /.test(line)).slice(0, 14).join("\n")
}

const passed = { src: false, tests: false }

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["src/ is the code you were given", () => {
    const original = join(here, "check", "original")
    const given = filesIn(original).map((name) => `src/${name}`)
    const yours = filesIn(join(here, "src")).map((name) => `src/${name}`)
    const extra = yours.filter((path) => !given.includes(path))
    const missing = given.filter((path) => !yours.includes(path))
    ensure(missing.length === 0, `${missing.join(", ")} is missing. This exercise changes tests only. Restore it, for example with \`git checkout -- src\`.`)
    ensure(extra.length === 0, `src/ has files that were not given: ${extra.join(", ")}. This exercise changes tests only.`)
    for (const path of given) {
      const was = readFileSync(join(original, path.slice("src/".length)), "utf8")
      const now = readFileSync(join(here, path), "utf8")
      if (was === now) continue
      const disables = (text) => text.match(/Stryker\s+disable/gi)?.length ?? 0
      const hidden = disables(now) > disables(was)
        ? "\nA `Stryker disable` comment hides mutants from the score. Whether a mutant is equivalent is decided in the code's own review, not by its tests."
        : ""
      throw new Error(`${path} is not the code you were given (first difference at line ${firstDifference(was, now)}). This exercise changes tests only. Restore it, for example with \`git checkout -- src\`.${hidden}`)
    }
    passed.src = true
  }],
  ["your tests pass", () => {
    ensure(existsSync(join(here, suite)), `there is no ${suite}`)
    tests(here, ["--test-timeout=10000", ...glob])
    passed.tests = true
  }],
  ["your tests use only the module's exports", () => {
    for (const name of filesIn(join(here, "test"))) {
      const text = readFileSync(join(here, "test", name), "utf8")
      ensure(!/check\//.test(text), `test/${name} reads from check/. Those files are the check's own.`)
      ensure(!/stryker/i.test(text), `test/${name} mentions StrykerJS. A test that knows it is being mutation-tested is testing the tool, not the code.`)
      if (!/\.[cm]?[jt]sx?$/.test(name)) continue
      const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")
      const specifiers = [...code.matchAll(/\b(?:from|import)\s*["']([^"']+)["']/g)].map((match) => match[1])
      for (const specifier of specifiers) {
        const local = specifier.startsWith(".") && ["src", "test"].includes(relative(here, resolve(here, "test", dirname(name), specifier)).split(sep)[0])
        ensure(
          allowed.has(specifier) || local,
          `test/${name} imports "${specifier}". Tests here may import node:test, node:assert, ${file} and files in test/, so that they reach the module only through what it exports.`
        )
      }
      const reach = [["process", /\bprocess\b/], ["globalThis", /\bglobalThis\b|\bglobal\./], ["import.meta", /\bimport\.meta\b/], ["import()", /\bimport\s*\(/], ["require()", /\brequire\s*\(/], ["eval", /\beval\b|\bFunction\s*\(/]]
      for (const [what, pattern] of reach) {
        ensure(!pattern.test(code), `test/${name} uses ${what}. A test of this module needs only the module's exports, not the process, the file system or globals.`)
      }
    }
  }],
  ["your tests pass when the code changes harmlessly", async () => {
    const [result] = await testsInCopies(here, glob, [{ [file]: perturb(given()) }])
    ensure(result.ok, `Your tests fail on ${file} with a comment line added and some local names changed, which changes nothing it does. They check the file's text, not what the module does:\n${firstFailure(result.output)}`)
  }],
  ["your tests pass on another correct version", async () => {
    const [result] = await testsInCopies(here, glob, [{ [file]: perturb(readFileSync(join(here, "check", "rewrite", "feedback.ts"), "utf8")) }])
    ensure(result.ok, `Your tests fail on a different implementation that gives the same answer for every input. They check how ${file} is written, not what it does:\n${firstFailure(result.output)}`)
  }],
  [`mutation score is at least ${bar}%`, async () => {
    ensure(passed.tests, "Skipped: StrykerJS needs your tests to pass first.")
    ensure(passed.src, "Skipped: src/ is not the code you were given, so its score would not mean anything.")
    // Set only by the authors' proof harness, to save time on answers it already knows are red. It can only
    // make this step fail.
    ensure(process.env.WORKSHOP_CHECK_SKIP_MUTATION !== "1", "skipped (harness)")
    const started = performance.now()
    // StrykerJS makes the mutants. Each is then written out as its own copy of the module, changed harmlessly,
    // and your tests run on it with plain node --test: killed if they fail, survived if they pass.
    const made = mutantsOf("feedback.ts", given())
    ensure(made.ok, `StrykerJS did not finish making the mutants:\n${made.output}`)
    const valid = made.mutants.filter((mutant) => mutant.status !== "Ignored")
    const ignored = made.mutants.length - valid.length
    ensure(
      score(made.mutants).errors === 0 && valid.length === mutants.valid && ignored === mutants.ignored,
      `StrykerJS made ${valid.length} mutants of ${file}, not ${mutants.valid}, so the score cannot be judged.`
    )
    const results = await testsInCopies(here, glob, valid.map((mutant) => ({ [file]: perturb(applyMutant(given(), mutant)) })))
    const alive = valid.filter((_, index) => results[index].ok)
    const detected = valid.length - alive.length
    const percent = `${((100 * detected) / valid.length).toFixed(1)}%`
    const listed = alive.slice(0, 15).map((mutant) => `  ${describe(mutant)}`)
    if (alive.length > 15) listed.push(`  … and ${alive.length - 15} more`)
    ensure((100 * detected) / valid.length >= bar, `${percent}. These changes to ${file} passed every test:\n${listed.join("\n")}`)
    const seconds = Math.round((performance.now() - started) / 1000)
    return `${percent} (${detected} of ${valid.length} killed, ${ignored} marked equivalent in src), ${seconds} s. Your tests ran on each of StrykerJS's mutants as its own copy of ${file}.`
  }],
  ["your tests catch the check's hidden bugs", async () => {
    const planted = filesIn(join(here, "check", "held-out"))
    ensure(planted.length > 0, "check/held-out/ is empty, so this cannot be judged")
    const results = await testsInCopies(here, glob, planted.map((name) => ({ [file]: perturb(readFileSync(join(here, "check", "held-out", name), "utf8")) })))
    const missed = results.filter((result) => result.ok || result.unloadable).length
    ensure(
      missed === 0,
      `Your tests pass on ${missed} of ${planted.length} versions of ${file} that have a bug the check planted. These bugs are not StrykerJS mutants, so a high score does not catch them. Check your tests against the rules at the top of ${file}.`
    )
    return `${planted.length} of ${planted.length} caught`
  }]
])
