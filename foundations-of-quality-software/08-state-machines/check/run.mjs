import { existsSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, examples, lint, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const machine = () => ensure(existsSync(`${here}/src/machine.ts`), "there is no src/machine.ts yet")

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["the examples still pass", () => examples(here)],
  ["the machine follows the rules", () => {
    machine()
    return tests(here, ["check/machine.test.ts"])
  }],
  ["the server does nothing the machine would not", () => {
    machine()
    ensure(readFileSync(`${here}/src/server.ts`, "utf8").includes("./machine.ts"), "src/server.ts does not use your machine")
    return tests(here, ["check/server.test.ts"])
  }]
])
