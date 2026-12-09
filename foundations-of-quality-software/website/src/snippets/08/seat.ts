// @expect default 0
// One seat on a flight, as a Decider: pure functions of the state, with no clock, no I/O and no mutation.

// #region types
export type Who = "ana" | "ben"

/** Where the seat stands. */
export type Seat =
  | { readonly _tag: "Free" }
  | { readonly _tag: "Held"; readonly by: Who }
  | { readonly _tag: "Booked"; readonly by: Who }

/** What someone asks for. */
export type Command =
  | { readonly _tag: "Hold"; readonly who: Who }
  | { readonly _tag: "Pay"; readonly who: Who }
  | { readonly _tag: "Release"; readonly who: Who }
  | { readonly _tag: "Cancel"; readonly who: Who }

/** What the rules decided a command means. Refused is a decision too: the person still gets a reply. */
export type Decision =
  | { readonly _tag: "SeatHeld"; readonly by: Who }
  | { readonly _tag: "SeatBooked"; readonly by: Who }
  | { readonly _tag: "SeatFreed" }
  | { readonly _tag: "Refused" }

/** The reply the person who sent the command gets. */
export type Result = "ok" | "refused"

export const initial: Seat = { _tag: "Free" }
// #endregion

// #region decide
/** The rules: given the seat and a command, what it means. Nothing changes here. */
export function decide(seat: Seat, command: Command): Decision {
  const mine = seat._tag !== "Free" && seat.by === command.who
  switch (command._tag) {
    case "Hold":
      return seat._tag === "Free" ? { _tag: "SeatHeld", by: command.who } : { _tag: "Refused" }
    case "Pay":
      return seat._tag === "Held" && mine ? { _tag: "SeatBooked", by: command.who } : { _tag: "Refused" }
    case "Release":
      return seat._tag === "Held" && mine ? { _tag: "SeatFreed" } : { _tag: "Refused" }
    case "Cancel":
      return seat._tag === "Booked" && mine ? { _tag: "SeatFreed" } : { _tag: "Refused" }
  }
}
// #endregion

// #region evolve
/** The consequences: given the seat and a decision, the next seat. */
export function evolve(seat: Seat, decision: Decision): Seat {
  switch (decision._tag) {
    case "SeatHeld":
      return { _tag: "Held", by: decision.by }
    case "SeatBooked":
      return { _tag: "Booked", by: decision.by }
    case "SeatFreed":
      return initial
    case "Refused":
      return seat
  }
}
// #endregion

// #region step
/** The reply, worked out from the decision alone. */
export function resultOf(decision: Decision): Result {
  return decision._tag === "Refused" ? "refused" : "ok"
}

/** One command, start to finish: decide, evolve, and reply. */
export function step(seat: Seat, command: Command): { readonly seat: Seat; readonly result: Result } {
  const decision = decide(seat, command)
  return { seat: evolve(seat, decision), result: resultOf(decision) }
}
// #endregion
