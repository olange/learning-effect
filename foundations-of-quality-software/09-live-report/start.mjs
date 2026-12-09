import { writeFileSync } from "node:fs"
import { isDeepStrictEqual } from "node:util"
import { afternoon, seeded } from "./afternoon.mjs"
import { makeBooth } from "./src/booth.ts"
import { instrument, replay } from "./src/report.ts"

const sentence = "I was in the workshop and then it said I wasn't signed in, but my vote still showed up on the slide."
const booth = instrument(makeBooth, () => Math.random().toString(36).slice(2, 8))
const { replies } = afternoon(booth, seeded(7))
const report = JSON.parse(JSON.stringify(booth.report(sentence)))
const again = replay(report, makeBooth)

console.log(`One person pressed "Something went wrong" and wrote:\n\n  ${sentence}\n`)
writeFileSync(new URL("./report.json", import.meta.url), JSON.stringify(report))
console.log(`The report your agent gets: ${Object.keys(report).join(", ")}`)
console.log("It is saved as report.json.")
console.log(`Replaying it gives back ${again.filter((reply, index) => isDeepStrictEqual(reply, replies[index])).length} of the afternoon's ${replies.length} replies.`)
