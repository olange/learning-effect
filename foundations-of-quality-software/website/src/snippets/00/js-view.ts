// @emit
// @expect default 1
function reserve(seats: number, guestId: string): string {
  return `${guestId} holds ${seats} seats`
}

const guestId = "g-12"
const seats = 3
reserve(guestId, seats)
