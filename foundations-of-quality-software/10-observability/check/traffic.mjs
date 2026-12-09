// The afternoon, as the load balancer recorded it.
const slugs = ["lunch", "editor", "indent", "Dinner-Friday", "dinner-saturday", "room-temp", "Pace", "volume", "talks", "coffee", "venue", "next-year"]
export const polls = slugs.map((slug, index) => ({ id: index + 1, slug, options: ["yes", "no"], closesAt: 40 + index * 5 }))

let state = 11
const random = () => {
  state = (state * 1103515245 + 12345) % 2147483648
  return state / 2147483648
}
const pick = (items) => items[Math.floor(random() * items.length)]

export const votes = Array.from({ length: 260 }, (_, index) => ({
  pollId: pick(polls).id,
  participant: `guest-${1 + Math.floor(random() * 30)}`,
  option: random() < 0.03 ? "maybe" : pick(["yes", "no"]),
  at: index / 4
}))
