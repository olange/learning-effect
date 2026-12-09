import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, lint, run, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))

await check([
  ["tsc (strict)", () => types(here)],
  ["every rule is on, and nothing is suppressed", () => {
    const text = readFileSync(`${here}/src/vote.ts`, "utf8")
    ensure(!/(ox|es)lint-disable|@effect-(diagnostics|ignore)|@ts-(ignore|expect-error|nocheck)/.test(text), "src/vote.ts silences a diagnostic")
    const { rules = {} } = JSON.parse(readFileSync(`${here}/.oxlintrc.json`, "utf8"))
    const down = Object.entries(rules).filter(([, level]) => !["error", "deny", 2].includes([level].flat()[0]))
    ensure(down.length === 0, `.oxlintrc.json still turns down ${down.map(([rule]) => rule).join(", ")}`)
    const local = run("effect-tsgo", ["oxlint", "--type-aware", "--disable-nested-config", "-c", ".oxlintrc.json", "src"], here)
    ensure(local.ok, local.output)
  }],
  ["the workshop's strict lint", () => lint(here)],
  ["phones, database, slides and dashboard agree", () => tests(here, ["check/session.test.mjs"])]
])
