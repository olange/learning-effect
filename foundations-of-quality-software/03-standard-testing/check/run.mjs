import { cpSync, existsSync, readFileSync, renameSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, failsOnOriginal, failsWhen, lint, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const levels = { unit: "overlay.ts", integration: "room.ts", system: "app.ts" }

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["the first vote still works", () => tests(here, ["--test-timeout=10000", "test/first-vote.test.ts"])],
  ...Object.entries(levels).flatMap(([level, file]) => {
    const test = `test/${level}.test.ts`
    return [
      [`${level} tests pass`, () => {
        ensure(existsSync(`${here}/${test}`), `there is no ${test} yet`)
        const imported = Object.values(levels).filter((name) => readFileSync(`${here}/${test}`, "utf8").includes(`../src/${name}"`))
        ensure(imported.includes(file), `${test} does not import src/${file}`)
        ensure(level === "system" || !imported.includes("app.ts"), `${test} goes through the whole app`)
        tests(here, ["--test-timeout=10000", test])
      }],
      [`${level} tests fail on the original src/${file}`, () => failsOnOriginal(here, test, file)]
    ]
  }),
  // Wraps your own overlay and breaks it.
  ["unit tests notice when other people's votes disappear", () =>
    failsWhen(here, "test/unit.test.ts", "a change of mind wipes everyone else's votes", (src) => {
      renameSync(`${src}/overlay.ts`, `${src}/yours.ts`)
      cpSync(`${here}/check/wipes.ts`, `${src}/overlay.ts`)
    })]
])
