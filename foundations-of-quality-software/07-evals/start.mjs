import { readFileSync, readdirSync } from "node:fs"
import { grade } from "./src/grade.ts"

const attempts = new URL("./attempts/", import.meta.url)
for (const name of readdirSync(attempts).sort()) {
  const verdict = (await grade(readFileSync(new URL(name, attempts), "utf8"))) ? "PASS" : "FAIL"
  console.log(`${name.replace(".patch", "")}  ${verdict}`)
}
