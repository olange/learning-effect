import { fileURLToPath } from "node:url"
import { check, examples, lint, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["the examples still pass", () => examples(here)],
  ["a report reproduces what happened", () => tests(here, ["check/report.test.mjs"])],
  ["it no longer happens", () => tests(here, ["check/booth.test.mjs"])]
])
