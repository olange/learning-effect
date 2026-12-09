import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import * as TestApp from "./TestApp.ts"

const preflight = (
  fetchRaw: (path: string, init?: RequestInit) => Effect.Effect<Response>,
  path: string
) =>
  Effect.map(
    fetchRaw(path, {
      method: "OPTIONS",
      headers: {
        origin: "https://slides.example",
        "access-control-request-method": "POST",
        "access-control-request-headers": "authorization, x-extra"
      }
    }),
    (response) => ({
      status: response.status,
      headers: Object.fromEntries(
        [...response.headers.entries()].filter(([name]) =>
          name.startsWith("access-control-")
        )
      )
    })
  )

describe("CORS", () => {
  it.effect("any origin may call the deck endpoints with GET or POST and an Authorization header", () =>
    Effect.gen(function*() {
      const { fetchRaw } = yield* TestApp.makeApp

      const answer = yield* preflight(fetchRaw, "/api/deck/polls/1/activate")
      const request = yield* fetchRaw("/api/deck/join", {
        headers: { origin: "https://slides.example" }
      })

      assert.deepStrictEqual(answer, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST",
          "access-control-allow-headers": "authorization",
          "access-control-max-age": "600"
        }
      })
      assert.strictEqual(
        request.headers.get("access-control-allow-origin"),
        "*"
      )
    }))

  it.effect("any origin may read a live results stream with GET", () =>
    Effect.gen(function*() {
      const { fetchRaw } = yield* TestApp.makeApp

      const answer = yield* preflight(fetchRaw, "/api/live/polls/1")

      assert.strictEqual(answer.status, 204)
      assert.strictEqual(answer.headers["access-control-allow-origin"], "*")
      assert.strictEqual(answer.headers["access-control-allow-methods"], "GET")
      assert.strictEqual(answer.headers["access-control-max-age"], "600")
    }))

  it.effect("endpoints that use the Participant cookie or Facilitator identity get no CORS headers", () =>
    Effect.gen(function*() {
      const { fetchRaw } = yield* TestApp.makeApp

      for (
        const path of [
          "/api/live/participant",
          "/api/live/presentations/1",
          "/api/facilitator/presentations",
          "/api/participant/snapshot",
          "/api/deckhand",
          "/api/live/pollster"
        ]
      ) {
        const answer = yield* preflight(fetchRaw, path)
        assert.deepStrictEqual(answer.headers, {}, path)
      }
    }))
})
