import assert from "node:assert/strict"
import { test } from "node:test"
import { makeApp } from "../src/app.ts"
import { overlay } from "../src/overlay.ts"

/** Each JSON line of a streamed response. A line can arrive split across chunks, or several in one. */
async function* lines(response: Response): AsyncGenerator<unknown> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffered = ""
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return
      buffered += decoder.decode(value, { stream: true })
      const parts = buffered.split("\n")
      buffered = parts.pop()!
      for (const part of parts) if (part.trim() !== "") yield JSON.parse(part)
    }
  } finally {
    await reader.cancel()
  }
}

test("one person votes once, and everything agrees", async () => {
  const none = { counts: { Pasta: 0, Pizza: 0 }, total: 0 }
  const one = { counts: { Pasta: 1, Pizza: 0 }, total: 1 }
  assert.deepEqual(overlay(none, undefined, "Pasta"), one)

  const app = makeApp(["Pasta", "Pizza"])
  const body = JSON.stringify({ participant: "ada", option: "Pasta" })
  const voted = await app.fetch("/votes", { method: "POST", headers: { "content-type": "application/json" }, body })
  assert.deepEqual(await voted.json(), one)
  assert.deepEqual(await (await app.fetch("/results")).json(), one)

  const live = lines(await app.fetch("/live"))
  assert.deepEqual((await live.next()).value, one)
  await live.return(undefined)
  await app.close()
})
