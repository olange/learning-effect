import { Effect } from "effect"
import { type Command, options, type ParticipantId, participants, type PollId, pollIds, type Result, type Status, type Tally, type View } from "./model.ts"

export interface Server {
  readonly handle: (command: Command) => Effect.Effect<Result>
  readonly screen: (who: ParticipantId) => View
  readonly results: (pollId: PollId) => Tally
}

/** The polling room. `io` is one trip to the database or the network, and takes as long as it takes. */
export function makeServer(io: Effect.Effect<void>): Server {
  const status: Record<PollId, Status> = { 1: "draft", 2: "draft" }
  const votes = new Map<string, number>()
  const totals: Record<PollId, number> = { 1: 0, 2: 0 }
  let revision = 0
  const screens = new Map<ParticipantId, View>(participants.map((who) => [who, { poll: undefined, option: undefined, revision }]))

  const show = Effect.fnUntraced(function*(who: ParticipantId) {
    const poll = pollIds.find((id) => status[id] === "active")
    const next = { poll, option: poll && votes.get(`${poll}:${who}`), revision }
    yield* io
    screens.set(who, next)
  })
  const refresh = Effect.forEach(participants, show, { concurrency: "unbounded", discard: true })

  const activate = Effect.fnUntraced(function*(pollId: PollId) {
    yield* io
    if (status[pollId] === "active") return "Idle" as const
    for (const id of pollIds) if (status[id] === "active") status[id] = "closed"
    status[pollId] = "active"
    revision += 1
    yield* refresh
    return "Updated" as const
  })

  const close = Effect.fnUntraced(function*(pollId: PollId) {
    yield* io
    if (status[pollId] !== "active") return "Idle" as const
    status[pollId] = "closed"
    revision += 1
    yield* refresh
    return "Updated" as const
  })

  const respond = Effect.fnUntraced(function*(who: ParticipantId, pollId: PollId, option: number) {
    const current = status[pollId]
    yield* io
    if (current !== "active" || !options[pollId].includes(option)) return "Rejected" as const
    const existing = votes.get(`${pollId}:${who}`)
    yield* io
    votes.set(`${pollId}:${who}`, option)
    if (existing === undefined) totals[pollId] += 1
    revision += 1
    yield* refresh
    return "Updated" as const
  })

  const handle = Effect.fn("handle")(function*(command: Command) {
    switch (command._tag) {
      case "Activate":
        return yield* activate(command.pollId)
      case "Close":
        return yield* close(command.pollId)
      case "Respond":
        return yield* respond(command.participantId, command.pollId, command.option)
    }
  })

  const results = (pollId: PollId): Tally => {
    const chosen = participants.map((who) => votes.get(`${pollId}:${who}`))
    const counts = Object.fromEntries(options[pollId].map((option) => [option, chosen.filter((vote) => vote === option).length]))
    return { total: totals[pollId], counts }
  }

  return { handle, screen: (who) => screens.get(who)!, results }
}
