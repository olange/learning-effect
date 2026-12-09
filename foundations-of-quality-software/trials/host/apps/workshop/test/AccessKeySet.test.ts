import { assert, describe, it } from "@effect/vitest"
import { CLOUDFLARE_ACCESS_JWT_HEADER } from "@workshop/domain"
import {
  ConfigProvider,
  Effect,
  Layer,
  type Metric,
  type Tracer
} from "effect"
import { FetchHttpClient } from "effect/http"
import * as FacilitatorIdentity from "../src/server/FacilitatorIdentity.ts"
import { Attr } from "../src/server/Telemetry.ts"
import * as TestAccess from "./TestAccess.ts"
import * as TestApp from "./TestApp.ts"

interface Fetched {
  readonly url: string
  readonly redirect: RequestInit["redirect"]
}

/** The production identity, with the network replaced by `respond`. */
const configuredIdentity = (
  fetched: Array<Fetched>,
  respond: () => Response
) =>
  FacilitatorIdentity.FacilitatorIdentityLayer.pipe(
    Layer.provide(
      ConfigProvider.layer(
        ConfigProvider.fromUnknown({
          CLOUDFLARE_ACCESS_TEAM_DOMAIN: TestAccess.TEAM_DOMAIN,
          CLOUDFLARE_ACCESS_AUD: TestAccess.AUDIENCE
        })
      )
    ),
    Layer.provide(
      Layer.succeed(FetchHttpClient.Fetch, (input, init) => {
        const request = new Request(input, init)
        fetched.push({ url: request.url, redirect: init?.redirect })
        return Promise.resolve(respond())
      })
    )
  )

const listWith = (fetchApp: typeof fetch, jwt: string) =>
  Effect.promise(() =>
    fetchApp("/api/facilitator/presentations", {
      headers: { [CLOUDFLARE_ACCESS_JWT_HEADER]: jwt }
    })
  )

describe("Cloudflare Access key set", () => {
  it.live("the configured identity checks Access JWTs against the team domain's key set, never following a redirect", () =>
    Effect.gen(function*() {
      const team = yield* TestAccess.makeTeam
      const fetched: Array<Fetched> = []
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchApp } = yield* TestApp.makeAppWith({
        spans,
        identity: configuredIdentity(fetched, () =>
          Response.json({ keys: [team.publicKey] }))
      })
      const token = yield* team.signToken({ email: "ada@example.com" })

      const otherApp = yield* team.signToken({
        email: "ada@example.com",
        audience: "another-app"
      })

      const response = yield* listWith(fetchApp, token)
      const refused = yield* listWith(fetchApp, otherApp)

      assert.strictEqual(response.status, 200)
      assert.strictEqual(refused.status, 401)
      assert.deepStrictEqual(yield* Effect.promise(() => response.json()), [])
      assert.isAbove(fetched.length, 0)
      for (const request of fetched) {
        assert.deepStrictEqual(request, {
          url: `https://${TestAccess.TEAM_DOMAIN}/cdn-cgi/access/certs`,
          redirect: "manual"
        })
      }
      assert.isTrue(
        spans.some((span) => span.name === "FacilitatorIdentity.identify")
      )
    }))

  it.live("when the key set can't be fetched the request is refused, logged and counted as a check that failed", () =>
    Effect.gen(function*() {
      const team = yield* TestAccess.makeTeam
      const spans: Array<Tracer.NativeSpan> = []
      const metrics: Metric.MetricRegistry = new Map()
      const logs: Array<TestApp.LogEntry> = []
      const { fetchApp } = yield* TestApp.makeAppWith({
        spans,
        metrics,
        logs,
        identity: configuredIdentity(
          [],
          () => new Response("down", { status: 503 })
        )
      })
      const token = yield* team.signToken({ email: "ada@example.com" })

      const response = yield* listWith(fetchApp, token)

      assert.strictEqual(response.status, 401)
      const gate = spans.find((span) => span.name === "Auth.facilitator")
      assert.strictEqual(gate!.attributes.get(Attr.authGate), "facilitator")
      assert.strictEqual(
        gate!.status._tag === "Ended" && gate!.status.exit._tag,
        "Failure"
      )
      const failures = TestApp.metricsIn(metrics)
        .filter((metric) => metric.id === "workshop.auth.failures")
        .map((metric) => ({
          gate: metric.attributes?.["gate"],
          reason: metric.attributes?.["reason"]
        }))
      assert.deepStrictEqual(failures, [
        { gate: "facilitator", reason: "checkFailed" }
      ])
      const logged = logs.filter((log) => log.level === "Error")
      assert.deepStrictEqual(
        logged.map((log) => ({
          message: log.message[0],
          gate: log.annotations[Attr.authGate],
          reason: log.annotations[Attr.authReason]
        })),
        [{
          message: "Authentication could not be checked",
          gate: "facilitator",
          reason: "checkFailed"
        }]
      )
    }))

  it.live("an Access JWT is refused unless it is from the team, unexpired, has an expiry and names an email", () =>
    Effect.gen(function*() {
      const team = yield* TestAccess.makeTeam
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchApp } = yield* TestApp.makeAppWith({
        spans,
        identity: team.identity
      })
      const email = "ada@example.com"
      const tokens = {
        otherIssuer: yield* team.signToken({
          email,
          issuer: "https://someone-else.cloudflareaccess.com"
        }),
        noExpiry: yield* team.signToken({ email, withoutExp: true }),
        blankEmail: yield* team.signToken({ email: "" }),
        noEmail: yield* team.signToken({ email, withoutEmail: true }),
        unknownKey: yield* team.signToken({ email, signedByUnknownKey: true }),
        otherAudience: yield* team.signToken({ email, audience: "other-app" })
      }

      const statuses: Record<string, number> = {}
      for (const [name, token] of Object.entries(tokens)) {
        statuses[name] = (yield* listWith(fetchApp, token)).status
      }
      const reasons = spans
        .filter((span) => span.name === "Auth.facilitator")
        .map((span) => span.attributes.get(Attr.authReason))

      assert.deepStrictEqual(statuses, {
        otherIssuer: 401,
        noExpiry: 401,
        blankEmail: 401,
        noEmail: 401,
        unknownKey: 401,
        otherAudience: 401
      })
      assert.deepStrictEqual(reasons, [
        "invalid",
        "invalid",
        "invalid",
        "invalid",
        "unknown",
        "invalid"
      ])
      assert.isTrue(
        spans
          .filter((span) => span.name === "Auth.facilitator")
          .every((span) =>
            span.status._tag === "Ended" && span.status.exit._tag === "Success"
          )
      )
    }))

  it.live("a blank or one-character Access JWT header is missing or malformed, in that order", () =>
    Effect.gen(function*() {
      const team = yield* TestAccess.makeTeam
      const spans: Array<Tracer.NativeSpan> = []
      const { fetchApp } = yield* TestApp.makeAppWith({
        spans,
        identity: team.identity
      })

      yield* listWith(fetchApp, "")
      yield* listWith(fetchApp, "x")

      assert.deepStrictEqual(
        spans
          .filter((span) => span.name === "Auth.facilitator")
          .map((span) => span.attributes.get(Attr.authReason)),
        ["missing", "malformed"]
      )
    }))
})
