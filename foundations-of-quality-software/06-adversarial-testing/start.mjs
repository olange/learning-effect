// The word cloud at the end of a talk. Each person sent what they sent, in this order.
import { cloud, collect } from "./src/cloud.ts"

const sent = [
  { who: "ada", text: "Effect" },
  { who: "ben", text: "effect" },
  { who: "ben", text: "Type safety" },
  { who: "cleo", text: "Type  safety" },
  { who: "cleo", text: "   " },
  { who: "dan", text: "fibers" },
  { who: "dan", text: "Effect " }
]
console.log("The word cloud:")
for (const { text, count } of cloud(collect(sent))) console.log(`  [${text}] ${count}`)
