// @expect default 6
// #region ids
declare const brand: unique symbol
type TicketId = string & { readonly [brand]: "TicketId" }
type UserId = string & { readonly [brand]: "UserId" }
const ticketId = (raw: string): TicketId => raw as TicketId
type ReplyId = string & { readonly [brand]: "ReplyId" }
// #endregion

// #region type
type Ticket =
  | { id: TicketId; status: "open" }
  | { id: TicketId; status: "assigned"; assignee: UserId }
  | { id: TicketId; status: "closed"; closedAt: Date }
// #endregion

// #region api
function assign(ticket: Ticket, user: UserId): Ticket {
  return { id: ticket.id, status: "assigned", assignee: user }
}
function findTicket(id: TicketId): Ticket | undefined {
  return undefined
}
declare const ticket: Ticket
declare const user: { id: UserId; name: string }
declare function reopenWith(ticket: Ticket, reply: ReplyId): Ticket
declare const supportReply: ReplyId
// #endregion

// #region bad
const a: Ticket = { id: ticketId("T-1"), status: "Closed" } // @mark
const b = ticket.status === "closd" // @mark
const c: Ticket = { id: ticketId("T-2"), status: "assigned" } // @mark
const d: Ticket = { id: ticketId("T-3"), status: "open", closedAt: new Date() } // @mark
const e = assign(ticket, ticket.id) // @mark
const f = findTicket(user.id) // @mark
const g = reopenWith(ticket, supportReply) // @mark
// #endregion
