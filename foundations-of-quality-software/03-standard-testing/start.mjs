// Ada votes for Pasta, then changes her mind. A slide is already open on the stage.
import { makeApp } from "./src/app.ts"
import { overlay } from "./src/overlay.ts"

const app = makeApp(["Pasta", "Pizza"])
const vote = async (option) => {
  const body = JSON.stringify({ participant: "ada", option })
  return (await app.fetch("/votes", { method: "POST", headers: { "content-type": "application/json" }, body })).json()
}

let slide
const stage = (await app.fetch("/live")).body.getReader()
const watching = (async () => {
  const decoder = new TextDecoder()
  let buffered = ""
  while (true) {
    const { value, done } = await stage.read()
    if (done) return
    buffered += decoder.decode(value, { stream: true })
    const parts = buffered.split("\n")
    buffered = parts.pop()
    for (const part of parts) if (part.trim() !== "") slide = JSON.parse(part)
  }
})()

const first = await vote("Pasta")
const phone = overlay(first, "Pasta", "Pizza")
const second = await vote("Pizza")
await new Promise((done) => setTimeout(done, 50))

console.log(`ada's phone: ${JSON.stringify(phone.counts)} of ${phone.total}`)
console.log(`results page: ${JSON.stringify(second.counts)} of ${second.total}`)
console.log(`slide on the stage: ${slide.total} votes`)
await stage.cancel()
await watching
await app.close()
