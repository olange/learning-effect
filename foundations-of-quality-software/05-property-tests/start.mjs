import { rankEntries } from "./src/rank.ts"

const room = ["cherry", "banana", "apple", "cherry", "banana"]
console.log(`The room typed: ${room.join(", ")}`)
for (const [index, { text, count }] of rankEntries(room, new Set()).entries()) {
  console.log(`${index + 1}. ${text} ${count}`)
}
