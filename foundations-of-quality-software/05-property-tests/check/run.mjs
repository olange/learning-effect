import { cpSync, existsSync, readFileSync, readdirSync, renameSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, examples, failsOnOriginal, failsWhen, lint, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const property = "test/property.test.ts"
// A property draws random inputs, so a run can miss a broken version by chance. Give it a few tries.
const attempts = 5

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["the examples still pass", () => examples(here)],
  ["the property holds", () => {
    ensure(existsSync(`${here}/${property}`), `there is no ${property} yet`)
    ensure(readFileSync(`${here}/${property}`, "utf8").includes("Arbitrary.check"), `${property} generates nothing. Those are examples.`)
    tests(here, [property])
  }],
  ["the property fails on the original src/rank.ts", () => failsOnOriginal(here, property, "rank.ts", { attempts })],
  // Each of these wraps your own function and breaks one rule, some of the time.
  ...readdirSync(`${here}/check/mutants`).map((mutant) => {
    const what = mutant.replace(".ts", "").replaceAll("-", " ")
    return [`the property notices when ${what}`, () =>
      failsWhen(here, property, what, (src) => {
        renameSync(`${src}/rank.ts`, `${src}/yours.ts`)
        cpSync(`${here}/check/mutants/${mutant}`, `${src}/rank.ts`)
      }, { attempts })]
  })
])
