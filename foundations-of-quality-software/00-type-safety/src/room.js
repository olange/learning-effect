export function poll(id, name, options) {
  return {
    id,
    name,
    options: new Map(Object.entries(options).map(([label, option]) => [label, option])),
    votes: new Map()
  }
}

export function token(id, name) {
  return { id, name }
}

/** The option with this label on this poll. */
export function option(poll, label) {
  const id = poll.options.get(label)
  if (id === undefined) throw new Error(`${poll.name} has no option ${label}`)
  return id
}

export function credit(poll, id, votes) {
  poll.votes.set(id, (poll.votes.get(id) ?? 0) + votes)
}

export function total(poll) {
  return [...poll.votes.values()].reduce((sum, votes) => sum + votes, 0)
}

export function bars(poll) {
  return [...poll.options].map(([label, id]) => ({ label, votes: poll.votes.get(id) ?? 0 }))
}

export function leader(poll) {
  return bars(poll).reduce((best, bar) => (bar.votes > best.votes ? bar : best))
}

export function paint(bar) {
  return `${bar.label} ${bar.votes}`
}

/** The presenter tokens that still work once this one is revoked. */
export function revoke(tokens, id) {
  return tokens.filter((token) => token.id !== id)
}
