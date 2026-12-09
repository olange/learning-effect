// @expect default 2
// #region ids
type TicketId = string
type UserId = string
const ticketId = (raw: string): TicketId => raw
type ReplyId = string
// #endregion

// #region type
type Ticket = {
  id: string
  status: "open" | "assigned" | "closed"
  assignee?: string
  closedAt?: Date
}
// #endregion

// #region api
function assign(ticket: Ticket, user: UserId): Ticket {
  return { ...ticket, status: "assigned", assignee: user }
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
