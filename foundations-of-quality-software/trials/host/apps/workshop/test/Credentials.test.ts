import { assert, describe, it } from "@effect/vitest"
import { createHash } from "node:crypto"
import { Effect, Layer, Redacted, Schema, type Tracer } from "effect"
import { Mac, SecureRandom } from "effect/crypto"
import { Base64Url } from "effect/encoding"
import { Jwk, Jwt } from "effect/jose"
import { TestClock } from "effect/testing"
import { PARTICIPANT_COOKIE } from "../src/server/ParticipantIdentity.ts"
import { Attr } from "../src/server/Telemetry.ts"
import * as TestApp from "./TestApp.ts"

const reasons = (spans: ReadonlyArray<Tracer.NativeSpan>, name: string) =>
  spans
    .filter((span) => span.name === name)
    .map((span) =>
      span.attributes.get(Attr.authResult) === "ok"
        ? "ok"
        : span.attributes.get(Attr.authReason)
    )

/** A Participant cookie signed with the app's own key, with any claims. */
const signCookie = (claims: Record<string, unknown>) =>
  Effect.gen(function*() {
    const keyBytes = createHash("sha256")
      .update("test-participant-cookie-key")
      .digest()
    const key = yield* Jwk.importSecret(
      Redacted.make(
        { kty: "oct", k: Base64Url.encode(new Uint8Array(keyBytes)) } as const
      ),
      "HS256"
    )
    const token = yield* Jwt.sign(
      Schema.Record(Schema.String, Schema.Unknown),
      claims,
      key
    )
    return Redacted.value(token)
  }).pipe(
    Effect.provide(
      Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto))
    ),
    Effect.orDie
  )

describe("Credentials", () => {
  it.effect("the Participant cookie is for the whole site", () =>
    Effect.gen(function*() {
      const { fetchRaw } = yield* TestApp.makeApp

      const response = yield* fetchRaw("/api/participant/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ joinCode: TestApp.TEST_JOIN_CODE })
      })
      const [cookie] = response.headers.getSetCookie()

      assert.isTrue(cookie!.startsWith(`${PARTICIPANT_COOKIE}=`))
      assert.include(
        cookie!.split(";").map((part) => part.trim().toLowerCase()),
        "path=/"
      )
    }))

  it.effect("the Participant cookie expires 24 hours after joining, to the second", () =>
    Effect.gen(function*() {
      const { makeClient } = yield* TestApp.makeApp
      const ada = yield* makeClient
      yield* TestClock.adjust("1000500 millis")
      yield* ada.participant.join({
        payload: { joinCode: TestApp.TEST_JOIN_CODE }
      })

      yield* TestClock.setTime((1000 + 24 * 60 * 60) * 1000 - 1)
      const justBefore = yield* Effect.exit(ada.participant.getSnapshot())
      yield* TestClock.setTime((1000 + 24 * 60 * 60) * 1000)
      const atExpiry = yield* Effect.exit(ada.participant.getSnapshot())

      assert.strictEqual(justBefore._tag, "Success")
      assert.strictEqual(atExpiry._tag, "Failure")
    }))

  it.effect("a Participant cookie is refused when blank, garbled, or missing its subject, expiry or valid claims", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchRaw } = yield* TestApp.makeAppWith({ spans })
      const far = 9_999_999_999
      const cookies = [
        "",
        "x",
        yield* signCookie({ exp: far, joinCodeVersion: 1 }),
        yield* signCookie({ sub: "ada", joinCodeVersion: 1 }),
        yield* signCookie({ sub: "ada", exp: far, joinCodeVersion: "one" })
      ]

      const statuses: Array<number> = []
      for (const cookie of cookies) {
        const response = yield* fetchRaw("/api/participant/snapshot", {
          headers: { cookie: `${PARTICIPANT_COOKIE}=${cookie}` }
        })
        statuses.push(response.status)
      }
      const valid = yield* signCookie({
        sub: "ada",
        exp: far,
        joinCodeVersion: 1
      })
      const accepted = yield* fetchRaw("/api/participant/snapshot", {
        headers: { cookie: `${PARTICIPANT_COOKIE}=${valid}` }
      })

      assert.deepStrictEqual(statuses, [401, 401, 401, 401, 401])
      assert.strictEqual(accepted.status, 200)
      assert.deepStrictEqual(reasons(spans, "Auth.participant"), [
        "missing",
        "malformed",
        "invalid",
        "invalid",
        "invalid",
        "ok"
      ])
    }))

  it.effect("a deck's Authorization header is a case-insensitive Bearer scheme, whitespace, then the whole secret", () =>
    Effect.gen(function*() {
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchRaw, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        spans
      })
      const { facilitator } = yield* makeFacilitatorClient()
      const { secret } = yield* facilitator.createPresenterToken()
      const statusWith = (authorization: string) =>
        Effect.map(
          fetchRaw("/api/deck/join", { headers: { authorization } }),
          (response) => response.status
        )

      const accepted = [
        yield* statusWith(`bearer ${secret}`),
        yield* statusWith(`BEARER  ${secret}`),
        yield* statusWith(`Bearer\t${secret}`)
      ]
      const refused = [
        yield* statusWith(""),
        yield* statusWith("x"),
        yield* statusWith(`Basic Bearer ${secret}`),
        yield* statusWith(`Bearer ${secret} extra`),
        yield* statusWith("Bearer x")
      ]

      assert.deepStrictEqual(accepted, [200, 200, 200])
      assert.deepStrictEqual(refused, [401, 401, 401, 401, 401])
      assert.deepStrictEqual(
        reasons(spans, "Auth.presenterToken").slice(3),
        ["missing", "malformed", "malformed", "malformed", "unknown"]
      )
    }))

  it.effect("a Presenter Token secret is pt_ and 32 random bytes in base64url", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()

      const created = yield* facilitator.createPresenterToken()

      assert.match(created.secret, /^pt_[A-Za-z0-9_-]{43}$/)
    }))

  it.effect("revoking a Presenter Token answers with that token, and revoking it again keeps the first revocation time", () =>
    Effect.gen(function*() {
      const { makeFacilitatorClient } = yield* TestApp.makeApp
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* facilitator.createPresenterToken()
      yield* TestClock.adjust("1 minute")
      const second = yield* facilitator.createPresenterToken()

      yield* TestClock.adjust("1 minute")
      const revoked = yield* facilitator.revokePresenterToken({
        params: { presenterTokenId: second.presenterToken.id }
      })
      yield* TestClock.adjust("1 minute")
      const again = yield* facilitator.revokePresenterToken({
        params: { presenterTokenId: second.presenterToken.id }
      })

      assert.deepStrictEqual(revoked, {
        ...second.presenterToken,
        revokedAt: 120_000
      })
      assert.deepStrictEqual(again, revoked)
      assert.deepStrictEqual(
        (yield* facilitator.listPresenterTokens()).map((token) =>
          token.revokedAt
        ),
        [120_000, null]
      )
      assert.strictEqual(first.presenterToken.createdAt, 0)
    }))
})
