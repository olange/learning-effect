// The tests, the coverage they reach, and what StrykerJS finds when it changes the code under them.
import { fileURLToPath } from "node:url"
import { mutationTest, score } from "../tools/mutation.mjs"
import { run } from "../tools/steps.mjs"

const here = fileURLToPath(new URL(".", import.meta.url))
const file = "src/feedback.ts"

console.log('Session feedback: "How likely are you to recommend this talk?" 0 to 10, on the last slide.')
console.log(`${file} turns the answers into the card the speaker sees.\n`)

const tests = run("node", ["--test", "--test-reporter=spec", "--test-timeout=10000", "--experimental-test-coverage", "--test-coverage-include=src/**", "test/*.test.ts"], here)
const stat = (name) => Number(tests.output.match(new RegExp(`^ℹ ${name} (\\d+)`, "m"))?.[1] ?? 0)
console.log("1. The tests")
console.log(`   ${stat("tests")} tests: ${stat("pass")} passed, ${stat("fail")} failed\n`)

const covered = tests.output.match(/feedback\.ts\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/)
console.log(`2. Coverage of ${file}`)
console.log(covered ? `   lines ${covered[1]}%   branches ${covered[2]}%   functions ${covered[3]}%\n` : "   no coverage report: the tests did not run\n")
const everyLine = covered?.[1] === "100.00"

const result = mutationTest(here, { mutate: [file] })
if (!result.ok) {
  console.log(`3. Mutation testing (StrykerJS)\n   StrykerJS did not finish. The tests must pass first.\n${result.output.replace(/^/gm, "   ")}`)
  process.exit(1)
}
const tally = score(result.mutants)
console.log(`3. Mutation testing (StrykerJS, ${tally.total} mutants, ${Math.round(result.seconds)} s)`)
console.log(`   killed ${tally.detected}, survived ${tally.survived + tally.noCoverage}, marked equivalent in src ${tally.ignored}`)
console.log(`   mutation score ${tally.percent.toFixed(2)}%\n`)

const alive = result.mutants.filter((mutant) => mutant.status === "Survived" || mutant.status === "NoCoverage")
if (alive.length > 0) {
  // One change per line, the first three lines in file order, so the output is the same on every run.
  const preferred = ["EqualityOperator", "StringLiteral", "ArithmeticOperator"]
  // Among those, the change closest to the original: `>=` becoming `>` reads better than `>=` becoming `<`.
  const shared = (mutant) => [...mutant.original].findIndex((char, index) => mutant.replacement[index] !== char)
  const rank = (mutant) => (preferred.includes(mutant.mutator) ? preferred.indexOf(mutant.mutator) : preferred.length) * 1000 - shared(mutant)
  const lines = [...new Set(alive.map((mutant) => mutant.line))].slice(0, 3)
  const shown = lines.map((line) => alive.filter((mutant) => mutant.line === line).sort((a, b) => rank(a) - rank(b))[0])
  const code = (text) => `\`${text.replace(/\s+/g, " ").trim()}\``
  const lead = alive.length === 1 ? "The one change" : alive.length <= 3 ? `The ${alive.length} changes` : `Three of the ${alive.length} changes`
  console.log(`   ${lead} that no test noticed:`)
  for (const mutant of shown) console.log(`     feedback.ts:${mutant.line}   ${code(mutant.original)}  became  ${code(mutant.replacement)}`)
  console.log("")
}

const ran = everyLine ? "Every line ran" : "Not every line ran"
console.log(alive.length === 0
  ? `${ran}, and every change to them was noticed.`
  : `${ran}. ${alive.length} of ${tally.valid} changes to those lines went unnoticed.`)
