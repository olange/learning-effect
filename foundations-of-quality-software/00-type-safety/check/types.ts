// What the compiler must refuse. Each line below is wrong, so each must be an error.
// "Unused '@ts-expect-error' directive" means your types still accept that line.
import { credit, option, paint, poll, revoke, token, total } from "../src/room.ts"

const lunch = poll(1, "lunch", { Pasta: 1, Pizza: 2 })
const drink = poll(2, "drink", { Water: 1, Wine: 2 })
const screen = token(1, "screen")

credit(lunch, option(lunch, "Pizza"), 1)
revoke([screen], screen.id)

// @ts-expect-error votes are counted in numbers
credit(lunch, option(lunch, "Pizza"), "1")

// @ts-expect-error a drink is not on the lunch poll
credit(lunch, option(drink, "Wine"), 1)

// @ts-expect-error a poll id is not a presenter token id
revoke([screen], lunch.id)

// @ts-expect-error a poll total is not a bar
paint({ pollId: lunch.id, votes: total(lunch) })
