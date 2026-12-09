// @expect default 0
// A library's loan desk: the rules as a pure model, for replaying a recorded afternoon.

// #region types
export type Request =
  | { readonly _tag: "Borrow"; readonly book: string; readonly who: string }
  | { readonly _tag: "Reserve"; readonly book: string; readonly who: string }
  | { readonly _tag: "Return"; readonly book: string }

export type Reply =
  | { readonly _tag: "Lent"; readonly who: string }
  | { readonly _tag: "Queued"; readonly position: number }
  | { readonly _tag: "Shelved" }
  | { readonly _tag: "HeldFor"; readonly who: string }
  | { readonly _tag: "Refused" }

/** Each book: who has it (or who it is held for), and who is waiting, first in line first. */
export interface Book {
  readonly lentTo: string | undefined
  readonly heldFor: string | undefined
  readonly queue: ReadonlyArray<string>
}
export type Desk = Readonly<Record<string, Book>>
// #endregion

const shelf: Book = { lentTo: undefined, heldFor: undefined, queue: [] }

// #region rules
/** The rules. When a book comes back, it goes to the first person in line. */
export function desk(state: Desk, request: Request): { readonly state: Desk; readonly reply: Reply } {
  const book = state[request.book] ?? shelf
  const put = (next: Book, reply: Reply) => ({ state: { ...state, [request.book]: next }, reply })
  switch (request._tag) {
    case "Borrow": {
      const free = book.lentTo === undefined && (book.heldFor === undefined || book.heldFor === request.who)
      return free ? put({ ...book, lentTo: request.who, heldFor: undefined }, { _tag: "Lent", who: request.who }) : { state, reply: { _tag: "Refused" } }
    }
    case "Reserve": {
      if (book.lentTo === undefined && book.heldFor === undefined) return { state, reply: { _tag: "Refused" } }
      const queue = [...book.queue, request.who]
      return put({ ...book, queue }, { _tag: "Queued", position: queue.length })
    }
    case "Return": {
      if (book.lentTo === undefined) return { state, reply: { _tag: "Refused" } }
      const [first, ...rest] = book.queue
      return first === undefined
        ? put(shelf, { _tag: "Shelved" })
        : put({ lentTo: undefined, heldFor: first, queue: rest }, { _tag: "HeldFor", who: first })
    }
  }
}
// #endregion

export const opened: Desk = {}
