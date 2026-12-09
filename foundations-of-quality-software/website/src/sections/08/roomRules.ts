// The polling session's written rules. Shown on the exercise page, and on the teach page before the
// question about what AI reviews found in the exercise's server, so both show the same words.
export const roomRules: ReadonlyArray<string> = [
  "There are two polls. A poll is a draft, then active, then closed. At most one is active.",
  "Activating a poll closes the other one if it was active. A closed poll can be activated again, and keeps its votes.",
  "Activating an active poll, or closing one that is not active, does nothing.",
  "A person has one vote on each poll. A second vote replaces the first. Voting again for the same option counts as a change.",
  "A vote is rejected, and stored nowhere, unless its poll is active and has that option.",
  "Every request (a `Command` in the exercise) that changes anything adds exactly one to the room's revision, however much it changes.",
]
