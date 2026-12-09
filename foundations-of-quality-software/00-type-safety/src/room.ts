// Brands exist only at compile time: each id is a plain number at runtime,
// but the checker keeps poll ids, token ids and option ids apart.
declare const pollBrand: unique symbol
declare const tokenBrand: unique symbol
declare const optionBrand: unique symbol

export type PollId = number & { readonly [pollBrand]: true }
export type TokenId = number & { readonly [tokenBrand]: true }
/** An option id that belongs to the poll whose labels are `L`. */
export type OptionId<L extends string> = number & { readonly [optionBrand]: L }

export type Poll<L extends string> = {
  readonly id: PollId
  readonly name: string
  readonly options: ReadonlyMap<L, OptionId<L>>
  readonly votes: Map<OptionId<L>, number>
}

export type Token = {
  readonly id: TokenId
  readonly name: string
}

/** One option of a poll and the votes it has. A poll total is not a bar. */
export type Bar = {
  readonly label: string
  readonly votes: number
}

export function poll<const O extends Record<string, number>>(id: number, name: string, options: O): Poll<keyof O & string> {
  type L = keyof O & string
  return {
    id: id as PollId,
    name,
    options: new Map(Object.entries(options).map(([label, option]) => [label as L, option as OptionId<L>])),
    votes: new Map()
  }
}

export function token(id: number, name: string): Token {
  return { id: id as TokenId, name }
}

/** The option with this label on this poll. */
export function option<L extends string>(poll: Poll<L>, label: NoInfer<L>): OptionId<L> {
  const id = poll.options.get(label)
  if (id === undefined) throw new Error(`${poll.name} has no option ${label}`)
  return id
}

/** A label typed in by hand, checked against the options of this poll. */
export function parseLabel<L extends string>(poll: Poll<L>, text: string): L {
  const label = [...poll.options.keys()].find((candidate) => candidate === text)
  if (label === undefined) throw new Error(`${poll.name} has no option ${text}`)
  return label
}

/** A vote count typed in by hand: a whole number, zero or more. */
export function parseVotes(text: string): number {
  if (!/^\d+$/.test(text.trim())) throw new Error(`${JSON.stringify(text)} is not a vote count`)
  return Number(text)
}

export function credit<L extends string>(poll: Poll<L>, id: NoInfer<OptionId<L>>, votes: number): void {
  poll.votes.set(id, (poll.votes.get(id) ?? 0) + votes)
}

export function total<L extends string>(poll: Poll<L>): number {
  return [...poll.votes.values()].reduce((sum, votes) => sum + votes, 0)
}

export function bars<L extends string>(poll: Poll<L>): Bar[] {
  return [...poll.options].map(([label, id]) => ({ label, votes: poll.votes.get(id) ?? 0 }))
}

export function leader<L extends string>(poll: Poll<L>): Bar {
  return bars(poll).reduce((best, bar) => (bar.votes > best.votes ? bar : best))
}

export function paint(bar: Bar): string {
  return `${bar.label} ${bar.votes}`
}

/** The presenter tokens that still work once this one is revoked. */
export function revoke(tokens: readonly Token[], id: TokenId): Token[] {
  return tokens.filter((token) => token.id !== id)
}
