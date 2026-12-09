import { assert, describe, it } from "@effect/vitest"
import { Effect, type Metric } from "effect"
import * as TestApp from "./TestApp.ts"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** Each series of a metric, its labels (without `isolate`) and its value. */
const seriesOf = (registry: Metric.MetricRegistry, id: string) =>
  TestApp.metricsIn(registry)
    .filter((metric) => metric.id === id)
    .map((metric) => {
      const { isolate: _, ...labels } = metric.attributes ?? {}
      const value = metric.type === "Counter"
        ? Number(metric.state.count)
        : metric.type === "Gauge"
        ? Number(metric.state.value)
        : undefined
      return { labels, value }
    })
    .sort((a, b) =>
      JSON.stringify(a.labels).localeCompare(JSON.stringify(b.labels))
    )

const sorted = <A extends { readonly labels: object }>(
  series: ReadonlyArray<A>
) =>
  [...series].sort((a, b) =>
    JSON.stringify(a.labels).localeCompare(JSON.stringify(b.labels))
  )

describe("Metrics", () => {
  it.effect("Responses are counted by Poll kind, outcome and whether they replaced an earlier one", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        metrics
      })
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)
      const grace = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const cloud = yield* facilitator.addWordCloudPoll({
        params: { presentationId: poll.presentationId },
        payload: { question: "One word?" }
      })
      const choose = (
        participant: TestApp.ApiClient,
        index: number
      ) =>
        participant.participant.respond({
          params: { pollId: poll.id },
          payload: { optionId: poll.options[index]!.id }
        })

      yield* Effect.flip(choose(ada, 0))
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* choose(ada, 0)
      yield* choose(ada, 1)
      yield* choose(grace, 0)
      yield* facilitator.activatePoll({ params: { pollId: cloud.id } })
      yield* ada.participant.respond({
        params: { pollId: cloud.id },
        payload: { text: "effect" }
      })
      const [graceId] = (yield* facilitator.listParticipants())
        .filter((participant) => participant.responseCount === 1)
        .map((participant) => participant.id)
      yield* facilitator.removeParticipant({
        params: { participantId: graceId! }
      })
      yield* Effect.flip(
        grace.participant.respond({
          params: { pollId: cloud.id },
          payload: { text: "effect" }
        })
      )

      assert.deepStrictEqual(
        seriesOf(metrics, "workshop.responses"),
        sorted([
          {
            labels: {
              "poll.kind": "unknown",
              outcome: "PollNotActive",
              replaced: "false"
            },
            value: 1
          },
          {
            labels: {
              "poll.kind": "multipleChoice",
              outcome: "stored",
              replaced: "false"
            },
            value: 2
          },
          {
            labels: {
              "poll.kind": "multipleChoice",
              outcome: "stored",
              replaced: "true"
            },
            value: 1
          },
          {
            labels: {
              "poll.kind": "wordCloud",
              outcome: "stored",
              replaced: "false"
            },
            value: 1
          },
          {
            labels: {
              "poll.kind": "unknown",
              outcome: "ParticipantRemoved",
              replaced: "false"
            },
            value: 1
          }
        ])
      )
    }))

  it.effect("every counter only goes up and every series names the isolate it lives in", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const { fetchRaw, makeClient, makeFacilitatorClient } = yield* TestApp
        .makeAppWith({ metrics })
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const ada = yield* TestApp.makeParticipant(makeClient)
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const stream = yield* TestApp.follow(ada.live.participant())
      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* ada.participant.respond({
        params: { pollId: poll.id },
        payload: { optionId: poll.options[0]!.id }
      })
      yield* fetchRaw("/api/participant/snapshot")
      yield* TestApp.settle
      yield* stream.close

      const snapshot = TestApp.metricsIn(metrics)
      const counters = snapshot.filter((metric) => metric.type === "Counter")
      assert.includeMembers(counters.map((metric) => metric.id), [
        "workshop.responses",
        "workshop.poll.transitions",
        "workshop.auth.failures",
        "workshop.joins",
        "workshop.live.broadcast.messages"
      ])
      for (const counter of counters) {
        assert.isTrue(
          counter.type === "Counter" && counter.state.incremental,
          counter.id
        )
      }
      const isolates = new Set(
        snapshot
          .filter((metric) => metric.id !== "workshop.live.streams")
          .map((metric) => metric.attributes?.["isolate"])
      )
      assert.strictEqual(isolates.size, 1)
      assert.match(String([...isolates][0]), UUID)
    }))

  it.effect("Poll transitions are counted by from, to and who made them, and no-ops aren't", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const { makeDeckClient, makeFacilitatorClient } = yield* TestApp
        .makeAppWith({ metrics })
      const { facilitator } = yield* makeFacilitatorClient()
      const first = yield* TestApp.addPoll(facilitator, "First?", ["A", "B"])
      const second = yield* TestApp.addPoll(facilitator, "Second?", ["A", "B"])
      const created = yield* facilitator.createPresenterToken()
      const { deck } = yield* makeDeckClient(created.secret)

      yield* facilitator.activatePoll({ params: { pollId: first.id } })
      yield* facilitator.activatePoll({ params: { pollId: second.id } })
      yield* facilitator.activatePoll({ params: { pollId: second.id } })
      yield* facilitator.closePoll({ params: { pollId: second.id } })
      yield* facilitator.closePoll({ params: { pollId: second.id } })
      yield* facilitator.closePoll({ params: { pollId: first.id } })
      yield* deck.activatePoll({ params: { pollId: first.id } })
      yield* deck.closePoll({ params: { pollId: first.id } })

      assert.deepStrictEqual(
        seriesOf(metrics, "workshop.poll.transitions"),
        sorted([
          {
            labels: { from: "draft", to: "active", actor: "facilitator" },
            value: 2
          },
          {
            labels: { from: "active", to: "closed", actor: "facilitator" },
            value: 2
          },
          {
            labels: { from: "closed", to: "active", actor: "deck" },
            value: 1
          },
          {
            labels: { from: "active", to: "closed", actor: "deck" },
            value: 1
          }
        ])
      )
    }))

  it.effect("joins are counted by outcome and whether the device was returning", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const { makeClient } = yield* TestApp.makeAppWith({ metrics })
      const ada = yield* makeClient

      yield* Effect.flip(
        ada.participant.join({ payload: { joinCode: "wrong" } })
      )
      yield* ada.participant.join({
        payload: { joinCode: TestApp.TEST_JOIN_CODE }
      })
      yield* ada.participant.join({
        payload: { joinCode: TestApp.TEST_JOIN_CODE }
      })

      assert.deepStrictEqual(
        seriesOf(metrics, "workshop.joins"),
        sorted([
          { labels: { outcome: "InvalidJoinCode", returning: "false" }, value: 1 },
          { labels: { outcome: "joined", returning: "false" }, value: 1 },
          { labels: { outcome: "joined", returning: "true" }, value: 1 }
        ])
      )
    }))

  it.effect("auth failures are counted by gate and reason", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const { fetchRaw, makeClient, makeFacilitatorClient } = yield* TestApp
        .makeAppWith({ metrics })
      const { facilitator } = yield* makeFacilitatorClient()
      const ada = yield* TestApp.makeParticipant(makeClient)

      yield* fetchRaw("/api/participant/snapshot")
      yield* fetchRaw("/api/facilitator/presentations")
      yield* fetchRaw("/api/deck/join")
      yield* fetchRaw("/api/deck/join", {
        headers: { authorization: "Bearer pt_unknown" }
      })
      yield* facilitator.changeJoinCode({ payload: { joinCode: "new-code" } })
      yield* Effect.flip(ada.participant.getSnapshot())

      assert.deepStrictEqual(
        seriesOf(metrics, "workshop.auth.failures"),
        sorted([
          { labels: { gate: "participant", reason: "missing" }, value: 1 },
          { labels: { gate: "facilitator", reason: "missing" }, value: 1 },
          { labels: { gate: "presenterToken", reason: "missing" }, value: 1 },
          { labels: { gate: "presenterToken", reason: "unknown" }, value: 1 },
          {
            labels: { gate: "participant", reason: "joinCodeChanged" },
            value: 1
          }
        ])
      )
    }))

  it.effect("live metrics count open streams per role, messages sent per role, and how long each broadcast took", () =>
    Effect.gen(function*() {
      const metrics: Metric.MetricRegistry = new Map()
      const logs: Array<TestApp.LogEntry> = []
      const { makeClient, makeFacilitatorClient } = yield* TestApp.makeAppWith({
        metrics,
        logs
      })
      const facilitatorClient = yield* makeFacilitatorClient()
      const { facilitator } = facilitatorClient
      const poll = yield* TestApp.addPoll(facilitator, "Tabs or spaces?", [
        "Tabs",
        "Spaces"
      ])
      const ada = yield* TestApp.makeParticipant(makeClient)
      const grace = yield* TestApp.makeParticipant(makeClient)
      const streams = [
        yield* TestApp.follow(ada.live.participant()),
        yield* TestApp.follow(grace.live.participant()),
        yield* TestApp.follow(ada.live.poll({ params: { pollId: poll.id } }))
      ]

      yield* facilitator.activatePoll({ params: { pollId: poll.id } })
      yield* TestApp.settle
      const afterBroadcast = {
        messages: seriesOf(metrics, "workshop.live.broadcast.messages"),
        failures: seriesOf(metrics, "workshop.live.send.failures")
      }
      const presenter = yield* TestApp.follow(
        facilitatorClient.live.presentation({
          params: { presentationId: poll.presentationId }
        })
      )
      const whileOpen = seriesOf(metrics, "workshop.live.streams")
      for (const stream of [...streams, presenter]) {
        yield* stream.close
      }
      const afterClose = seriesOf(metrics, "workshop.live.streams")

      assert.deepStrictEqual(afterBroadcast, {
        messages: sorted([
          { labels: { role: "participant" }, value: 2 },
          { labels: { role: "poll" }, value: 1 }
        ]),
        failures: []
      })
      assert.deepStrictEqual(
        whileOpen,
        sorted([
          { labels: { role: "participant" }, value: 2 },
          { labels: { role: "poll" }, value: 1 },
          { labels: { role: "presentation" }, value: 1 }
        ])
      )
      assert.deepStrictEqual(
        afterClose.map((series) => series.value),
        [0, 0, 0]
      )
      const duration = TestApp.metricsIn(metrics).find((metric) =>
        metric.id === "workshop.live.broadcast.duration"
      )
      assert.strictEqual(duration?.type, "Histogram")
      if (duration?.type !== "Histogram") {
        return
      }
      const histogram = duration.state
      assert.deepStrictEqual(
        histogram.buckets.map(([boundary]) => boundary),
        [5, 10, 25, 50, 100, 250, 500, 1000, 2500]
      )
      assert.strictEqual(histogram.count, 1)
      // The test clock stands still while the broadcast runs.
      assert.strictEqual(histogram.sum, 0)
      assert.deepStrictEqual(
        logs.filter((log) => log.level === "Warn").map((log) => log.message),
        []
      )
    }))
})
