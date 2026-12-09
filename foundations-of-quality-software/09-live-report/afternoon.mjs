// A whole afternoon at the booth: forty people, several join codes, and a lot of phones waking up.

/** @returns every reply, and how many votes were counted for a phone that had just been told it was signed out. */
export function afternoon(booth, random) {
  const pick = (items) => items[Math.floor(random() * items.length)]
  const replies = []
  const send = (request) => {
    const reply = booth.send(request)
    replies.push(reply)
    return reply
  }
  let { code } = send({ _tag: "Rotate" })
  const phones = Array.from({ length: 40 }, (_, index) => ({ who: `guest-${index + 1}`, session: undefined, signedOut: false }))
  let ghosts = 0
  for (let turn = 0; turn < 600; turn++) {
    const phone = pick(phones)
    const chance = random()
    if (chance < 0.01) {
      ;({ code } = send({ _tag: "Rotate" }))
    } else if (phone.session === undefined || (phone.signedOut && chance < 0.6)) {
      const reply = send({ _tag: "Join", who: phone.who, code })
      phone.session = reply.session
      phone.signedOut = false
    } else if (chance < 0.5) {
      phone.signedOut = send({ _tag: "Look", session: phone.session })._tag === "SignedOut"
    } else {
      const reply = send({ _tag: "Vote", session: phone.session, option: pick(["Pasta", "Pizza"]) })
      if (phone.signedOut && reply._tag === "Counted") ghosts += 1
      phone.signedOut = reply._tag === "SignedOut"
    }
  }
  return { replies, ghosts }
}

export function seeded(seed) {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}
