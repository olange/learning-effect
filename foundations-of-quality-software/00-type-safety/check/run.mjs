import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, run, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))

await check([
  ["src/ is TypeScript", () => {
    const left = readdirSync(`${here}/src`).filter((name) => name.endsWith(".js"))
    ensure(left.length === 0, `still JavaScript: ${left.join(", ")}`)
  }],
  ["the types have no escape hatch", () => {
    for (const name of readdirSync(`${here}/src`)) {
      for (const [index, line] of readFileSync(`${here}/src/${name}`, "utf8").split("\n").entries()) {
        const code = line.replace(/"[^"]*"|`[^`]*`/g, "").replace(/\/\/.*|^ *\/?\*.*/, "")
        ensure(!/\bany\b/.test(code) && !/@ts-(ignore|expect-error|nocheck)/.test(line), `src/${name}:${index + 1} turns the checker off`)
      }
    }
  }],
  ["tsc (strict) accepts src/ and refuses check/types.ts", () => types(here)],
  ["the closing report is right", () => {
    const { output } = run("node", ["start.mjs"], here)
    ensure(output === readFileSync(`${here}/check/report.txt`, "utf8").trim(), output)
  }]
])
