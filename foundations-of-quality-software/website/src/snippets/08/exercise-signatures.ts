// @expect default 0
// The three functions src/machine.ts exports, as the exercise states them. The real types are in
// the exercise's src/model.ts; these stand-ins only let the signatures type-check here.
type Room = { readonly revision: number }
type Command = { readonly _tag: string }
type Decision = { readonly _tag: string }
type Result = "Idle" | "Rejected" | "Updated"

// #region signatures
// The types are in src/model.ts. They have the same roles as the seat's on the teaching page.
//   Room      the state of the polling session everyone has joined (see "The rules of the room")
//   Command   what someone asks for: activate a poll, close it, or vote
//   Decision  what the rules decided a command means
//             (Ignored and Refused are decisions too: the phone still gets a reply)
//   Result    the reply the phone gets. resultOf in src/model.ts works it out from the Decision:
//             Ignored -> Idle, Refused -> Rejected, any decision that changes the room -> Updated
declare function decide(room: Room, command: Command): Decision
declare function evolve(room: Room, decision: Decision): Room
declare function step(room: Room, command: Command): { readonly room: Room; readonly result: Result }
// #endregion
