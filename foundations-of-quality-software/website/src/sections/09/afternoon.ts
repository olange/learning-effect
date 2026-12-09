// A recorded afternoon at a library's loan desk, for the tape and the bundle. The replies are
// what the desk as deployed gave: it hands a returned book to the last person in line, not the
// first. The rules in src/snippets/09/library.ts say the first. This is teaching data only.
import { desk, opened, type Desk, type Reply, type Request } from "../../snippets/09/library.ts"

export interface Entry {
  readonly at: string
  readonly request: Request
  readonly reply: Reply
}

/** The desk as deployed: the same rules, except that a returned book goes to the last in line. */
export function deployed(state: Desk, request: Request): { readonly state: Desk; readonly reply: Reply } {
  const book = state[request.book]
  if (request._tag === "Return" && book && book.lentTo !== undefined && book.queue.length > 1) {
    const last = book.queue[book.queue.length - 1] ?? ""
    return { state: { ...state, [request.book]: { lentTo: undefined, heldFor: last, queue: book.queue.slice(0, -1) } }, reply: { _tag: "HeldFor", who: last } }
  }
  return desk(state, request)
}

const requests: ReadonlyArray<readonly [string, Request]> = [
  ["13:02", { _tag: "Borrow", book: "Dune", who: "ana" }],
  ["13:10", { _tag: "Borrow", book: "Emma", who: "ben" }],
  ["13:15", { _tag: "Reserve", book: "Dune", who: "cy" }],
  ["13:21", { _tag: "Borrow", book: "Kindred", who: "dev" }],
  ["13:40", { _tag: "Return", book: "Emma" }],
  ["13:44", { _tag: "Reserve", book: "Kindred", who: "eli" }],
  ["13:58", { _tag: "Borrow", book: "Emma", who: "cy" }],
  ["14:05", { _tag: "Reserve", book: "Dune", who: "ben" }],
  ["14:20", { _tag: "Borrow", book: "Dune", who: "eli" }],
  ["14:31", { _tag: "Return", book: "Kindred" }],
  ["14:40", { _tag: "Borrow", book: "Kindred", who: "ana" }],
  ["14:52", { _tag: "Borrow", book: "Kindred", who: "eli" }],
  ["15:03", { _tag: "Reserve", book: "Emma", who: "ana" }],
  ["15:17", { _tag: "Return", book: "Dune" }],
  ["15:20", { _tag: "Borrow", book: "Dune", who: "cy" }],
  ["15:26", { _tag: "Borrow", book: "Dune", who: "ben" }],
  ["15:40", { _tag: "Return", book: "Emma" }],
  ["15:52", { _tag: "Borrow", book: "Emma", who: "ana" }],
  ["16:05", { _tag: "Reserve", book: "Kindred", who: "dev" }],
  ["16:18", { _tag: "Return", book: "Kindred" }],
  ["16:30", { _tag: "Borrow", book: "Kindred", who: "dev" }],
  ["16:44", { _tag: "Reserve", book: "Dune", who: "ana" }],
  ["16:51", { _tag: "Return", book: "Dune" }],
  ["16:58", { _tag: "Borrow", book: "Dune", who: "cy" }],
]

/** Run the requests through a desk, keeping every reply and the state after each one. */
export function play(run: typeof desk, list: ReadonlyArray<readonly [string, Request]> = requests) {
  let state: Desk = opened
  return list.map(([at, request]) => {
    const next = run(state, request)
    state = next.state
    return { at, request, reply: next.reply, state }
  })
}

export const tape: ReadonlyArray<Entry> = play(deployed).map(({ at, request, reply }) => ({ at, request, reply }))
export const requestList = requests

export const replyText = (r: Reply): string => {
  switch (r._tag) {
    case "Lent":
      return `lent to ${r.who}`
    case "Queued":
      return `queued, place ${r.position}`
    case "Shelved":
      return "back on the shelf"
    case "HeldFor":
      return `held for ${r.who}`
    case "Refused":
      return "refused"
  }
}

export const requestText = (r: Request): string =>
  r._tag === "Return" ? `return ${r.book}` : `${r.who} ${r._tag === "Borrow" ? "borrows" : "reserves"} ${r.book}`

export const sameReply = (a: Reply, b: Reply) => JSON.stringify(a) === JSON.stringify(b)
