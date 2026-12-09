import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { check, ensure, examples, lint, run, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const attacks = "test/attacks.test.ts"

/** Each test in `file`, and whether it passed, when run against `src/` as `prepare` leaves it in a copy. */
function verdicts(file, prepare) {
  const scratch = mkdtempSync(join(here, ".check-"))
  try {
    for (const name of ["src", "test", "check"]) cpSync(join(here, name), join(scratch, name), { recursive: true })
    prepare(join(scratch, "src"))
    const { output } = run("node", ["--test", "--test-reporter=tap", "--test-timeout=10000", file], scratch)
    ensure(
      !/ERR_MODULE_NOT_FOUND|does not provide an export named|ERR_INVALID_TYPESCRIPT_SYNTAX/.test(output),
      `${file} could not be loaded:\n${output}`
    )
    // Top-level tests only: a describe block reports its own line, and so does each test in it.
    return [...output.matchAll(/^\s*(not ok|ok) \d+ - (.*?)(?: # .*)?$/gm)].map(([, status, name]) => ({ name, passed: status === "ok" }))
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["the examples still pass", () => examples(here)],
  ["every attack is a test that fails on the code you were given", () => {
    ensure(existsSync(join(here, attacks)), `there is no ${attacks} yet`)
    const found = verdicts(attacks, (src) => cpSync(join(here, "check", "original", "entry.ts"), join(src, "entry.ts")))
    ensure(found.length > 0, `${attacks} has no tests`)
    const idle = found.filter(({ passed }) => passed).map(({ name }) => `  ${name}`)
    ensure(idle.length === 0, `these pass on the code you were given, so they prove nothing:\n${idle.join("\n")}`)
    return `${found.length} attack${found.length === 1 ? "" : "s"}`
  }],
  ["your attacks pass on your repaired code", () => tests(here, [attacks])],
  ["your code survives attacks you have not seen", () => {
    const found = verdicts("check/held-out.test.ts", () => {})
    const broken = found.filter(({ passed }) => !passed).length
    ensure(broken === 0, `${broken} of ${found.length} held-out attacks still break src/entry.ts`)
  }]
])
