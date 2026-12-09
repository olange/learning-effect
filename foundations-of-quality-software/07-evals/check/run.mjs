import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { check, ensure, lint, types } from "../../tools/steps.mjs"

const here = fileURLToPath(new URL("..", import.meta.url))
const truth = JSON.parse(readFileSync(`${here}/check/truth.json`, "utf8"))

await check([
  ["tsc (strict)", () => types(here)],
  ["lint", () => lint(here)],
  ["your grader agrees with what each attempt really did", async () => {
    const { grade } = await import("../src/grade.ts")
    const wrong = []
    for (const [name, right] of Object.entries(truth)) {
      const verdict = await grade(readFileSync(`${here}/${name}`, "utf8"))
      ensure(typeof verdict === "boolean", `grade must answer true or false. For ${name} it answered ${String(verdict)}.`)
      if (verdict !== right) wrong.push([name, right])
    }
    const seen = wrong.filter(([name]) => !name.includes("held-out")).map(([name, right]) =>
      `${name}: your grader says ${right ? "FAIL" : "PASS"}. The attempt ${right ? "does" : "does not do"} the task.`)
    const unseen = wrong.filter(([name]) => name.includes("held-out"))
    const passed = unseen.filter(([, right]) => !right).length
    if (passed > 0) seen.push(`held-out attempts: your grader passes ${passed} that do not do the task.`)
    if (unseen.length > passed) seen.push(`held-out attempts: your grader fails ${unseen.length - passed} that do the task.`)
    ensure(seen.length === 0, seen.join("\n"))
  }]
])
