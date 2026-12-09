// @expect default 7
// #region ids
declare const brand: unique symbol
// Each ticket belongs to a queue, such as "billing" or "support"; the queue's name is in its brands.
type TicketId<Queue extends string = string> = string & { readonly [brand]: `TicketId of ${Queue}` }
type UserId = string & { readonly [brand]: "UserId" }
const ticketId = (raw: string): TicketId => raw as TicketId
type ReplyId<Queue extends string = string> = string & { readonly [brand]: `ReplyId of ${Queue}` }
// #endregion

// #region type
type Ticket<Queue extends string = string> =
  | { id: TicketId<Queue>; status: "open" }
  | { id: TicketId<Queue>; status: "assigned"; assignee: UserId }
  | { id: TicketId<Queue>; status: "closed"; closedAt: Date }
// #endregion

// #region api
function assign<Queue extends string>(ticket: Ticket<Queue>, user: UserId): Ticket<Queue> {
  return { id: ticket.id, status: "assigned", assignee: user }
}
function findTicket(id: TicketId): Ticket | undefined {
  return undefined
}
declare const ticket: Ticket<"billing">
declare const user: { id: UserId; name: string }
// NoInfer: the queue comes from the ticket alone, so the reply must be from the same queue.
declare function reopenWith<Queue extends string>(ticket: Ticket<Queue>, reply: ReplyId<NoInfer<Queue>>): Ticket<Queue>
declare const supportReply: ReplyId<"support">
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
