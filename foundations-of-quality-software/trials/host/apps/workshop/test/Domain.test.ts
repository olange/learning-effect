import { assert, describe, it } from "@effect/vitest"
import {
  DASHBOARD_PATH,
  DECK_API_PREFIX,
  JOIN_PATH,
  joinUrl,
  LIVE_POLLS_PREFIX,
  LiveMessage,
  NEW_PRESENTATION_PATH,
  OTLP_PROXY_STATUS_PATH,
  PARTICIPANTS_PATH,
  PollId,
  PresentationId,
  presentationPath,
  PRESENTER_TOKENS_PATH,
  presentPath,
  resultsPath
} from "@workshop/domain"
import { Schema } from "effect"

describe("Domain", () => {
  it("page paths", () => {
    assert.deepStrictEqual(
      {
        dashboard: DASHBOARD_PATH,
        newPresentation: NEW_PRESENTATION_PATH,
        presentation: presentationPath(PresentationId.make(7)),
        participants: PARTICIPANTS_PATH,
        presenterTokens: PRESENTER_TOKENS_PATH,
        present: presentPath(PresentationId.make(7)),
        results: resultsPath(PollId.make(3)),
        join: JOIN_PATH,
        joinUrl: joinUrl("https://workshop.example", "a b&c")
      },
      {
        dashboard: "/dashboard",
        newPresentation: "/dashboard?new",
        presentation: "/dashboard?presentation=7",
        participants: "/dashboard/participants",
        presenterTokens: "/dashboard/presenter-tokens",
        present: "/dashboard/presentations/7/present",
        results: "/dashboard/polls/3/results",
        join: "/join",
        joinUrl: "https://workshop.example/join?code=a%20b%26c"
      }
    )
  })

  it("API paths outside the HttpApi", () => {
    assert.deepStrictEqual(
      [DECK_API_PREFIX, LIVE_POLLS_PREFIX, OTLP_PROXY_STATUS_PATH],
      ["/api/deck", "/api/live/polls", "/api/otlp/status"]
    )
  })

  it("a live message is any of the three tagged snapshots", () => {
    const decode = Schema.decodeUnknownSync(LiveMessage)
    const results = {
      pollId: 1,
      status: "active",
      kind: "multipleChoice",
      question: "Tabs?",
      hidden: false,
      options: [{ id: 1, label: "Tabs", count: 1 }],
      entries: [],
      total: 1,
      revision: 2
    }
    const messages: ReadonlyArray<unknown> = [
      {
        _tag: "ParticipantSnapshot",
        snapshot: { activePoll: null, response: null, revision: 1 },
        traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01"
      },
      { _tag: "ResultsSnapshot", snapshot: results, traceparent: "t" },
      {
        _tag: "PresenterSnapshot",
        snapshot: {
          presentationId: 1,
          joinCode: "code",
          activePoll: results,
          revision: 2
        },
        traceparent: "t"
      }
    ]

    assert.deepStrictEqual(messages.map((message) => decode(message)), messages)
  })
})
