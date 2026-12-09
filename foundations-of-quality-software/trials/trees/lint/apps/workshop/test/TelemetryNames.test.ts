import { assert, describe, it } from "@effect/vitest"
import { Effect, Metric } from "effect"
import * as Telemetry from "../src/server/Telemetry.ts"
import * as TestApp from "./TestApp.ts"

describe("Telemetry names", () => {
  // Dashboards and alerts query these names: renaming one breaks them.
  it("span and log attributes", () => {
    assert.deepStrictEqual(Telemetry.Attr, {
      presentationId: "workshop.presentation.id",
      pollId: "workshop.poll.id",
      pollKind: "workshop.poll.kind",
      pollStatus: "workshop.poll.status",
      pollStatusFrom: "workshop.poll.status.from",
      pollStatusTo: "workshop.poll.status.to",
      actor: "workshop.actor",
      participantId: "workshop.participant.id",
      facilitatorId: "workshop.facilitator.id",
      presenterTokenId: "workshop.presenter_token.id",
      responseKind: "workshop.response.kind",
      responseReplaced: "workshop.response.replaced",
      entryLength: "workshop.entry.length",
      authGate: "workshop.auth.gate",
      authResult: "workshop.auth.result",
      authReason: "workshop.auth.reason",
      joinReturning: "workshop.join.returning",
      joinCodeVersion: "workshop.join_code.version",
      liveRole: "workshop.live.role",
      liveBatchChanges: "workshop.live.batch.changes",
      liveBatchAllParticipants: "workshop.live.batch.all_participants",
      liveBatchRecipientsParticipant: "workshop.live.batch.recipients.participant",
      liveBatchRecipientsPoll: "workshop.live.batch.recipients.poll",
      liveBatchRecipientsPresentation:
        "workshop.live.batch.recipients.presentation",
      liveBatchMessages: "workshop.live.batch.messages",
      liveBatchSendFailures: "workshop.live.batch.send_failures",
      liveBatchSnapshotFailures: "workshop.live.batch.snapshot_failures",
      resultsCached: "workshop.results.cached"
    })
  })

  it.effect("the send failures counter, which only a lost live message moves", () =>
    Effect.gen(function*() {
      const registry: Metric.MetricRegistry = new Map()

      yield* Telemetry.record(Telemetry.sendFailures, 2, { role: "poll" }).pipe(
        Effect.provideService(Metric.MetricRegistry, registry)
      )

      const [series] = TestApp.metricsIn(registry)
      assert.strictEqual(series?.id, "workshop.live.send.failures")
      assert.strictEqual(series?.attributes?.["role"], "poll")
      assert.deepStrictEqual(series?.state, { count: 2, incremental: true })
    }))
})
