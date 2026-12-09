import { fileURLToPath } from "node:url"
import { check, tests, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))

await check([
  ["the error channel names every failure, and reply answers them all", () => types(here)],
  ["every voter reads the right sentence", () => tests(here, ["check/replies.test.ts"])]
])
