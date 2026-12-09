import { assert, describe, it } from "@effect/vitest"
import {
  CLOUDFLARE_ACCESS_JWT_HEADER,
  STAND_IN_FACILITATOR_HEADER
} from "@workshop/domain"
import { Effect, Redacted } from "effect"
import { Headers, HttpMiddleware, HttpServerRequest, UrlParams } from "effect/http"
import { EventLayer, isOtlpProxyRequest } from "../src/server/HttpTracing.ts"

const requestTo = (url: string) =>
  HttpServerRequest.fromWeb(new Request(new URL(url, "http://localhost")))

describe("HTTP tracing", () => {
  it.effect("traces leave out every credential header, including the Access JWT and stand-in email", () =>
    Effect.gen(function*() {
      const names = yield* Headers.CurrentRedactedNames
      const sensitive = [
        "authorization",
        "cookie",
        "set-cookie",
        "x-api-key",
        CLOUDFLARE_ACCESS_JWT_HEADER,
        STAND_IN_FACILITATOR_HEADER
      ]
      const headers = Headers.fromInput({
        ...Object.fromEntries(sensitive.map((name) => [name, "secret"])),
        accept: "text/event-stream"
      })

      const redacted = Headers.redact(headers, names)

      for (const name of sensitive) {
        assert.isTrue(Redacted.isRedacted(redacted[name]), name)
      }
      assert.strictEqual(redacted["accept"], "text/event-stream")
    }).pipe(Effect.provide(EventLayer)))

  it.effect("traced URLs leave out signed-URL parameters and the Join Code", () =>
    Effect.gen(function*() {
      const names = yield* UrlParams.CurrentRedactedNames
      const params = [
        "X-Amz-Signature",
        "X-Amz-Credential",
        "X-Amz-Security-Token",
        "AWSAccessKeyId",
        "Signature",
        "sig",
        "X-Goog-Signature",
        "code"
      ]
      const url = `https://workshop.example/join?${
        params.map((name) => `${name}=secret`).join("&")
      }&size=1`

      const redacted = UrlParams.redactUrl(url, names)

      assert.notInclude(redacted, "secret")
      assert.include(redacted, "size=1")
    }).pipe(Effect.provide(EventLayer)))

  it.effect("requests to the OTLP relay, and only those, are not traced", () =>
    Effect.gen(function*() {
      const disabled = yield* HttpMiddleware.TracerDisabledWhen

      assert.deepStrictEqual(
        [
          "/api/otlp",
          "/api/otlp/v1/traces",
          "/api/otlp/status",
          "/api/otlpx",
          "/api/facilitator/presentations",
          "/x/api/otlp/"
        ].map((url) => disabled(requestTo(url))),
        [true, true, true, false, false, false]
      )
      assert.isTrue(isOtlpProxyRequest(requestTo("/api/otlp")))
    }).pipe(Effect.provide(EventLayer)))
})
